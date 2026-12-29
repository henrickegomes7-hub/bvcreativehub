import { randomBytes, randomInt, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { QueryResultRow } from 'pg';
import {
  publicUser,
  normalizeEmail,
  validCredentials,
  validEmailAndPassword,
  readSessionCookie,
  sessionHash,
  requireUser,
  requireAdmin,
  canAccessAdmin,
  type AuthenticatedRequest,
  createSession,
  sessionCookie,
} from './auth.js';
import { sendMail } from './mail.js';
import { PASSWORD_RESET_EXPIRY_MINUTES, passwordResetEmail } from './passwordResetEmail.js';
import { logAuthEvent } from './audit.js';
import { type DatabaseClient, databaseErrorCode, ensureDatabaseSchema, getPool, isDatabaseConfigured } from './database.js';

interface UserRow extends QueryResultRow {
  id: string;
  name: string;
  email: string;
  role: 'requester' | 'admin';
  password_hash: string;
}

export function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return deriveKey(password, salt, 64).then((key) => `${salt.toString('hex')}:${key.toString('hex')}`);
}

function deriveKey(password: string, salt: Buffer, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, length, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await deriveKey(password, Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
});

// The process-local limiter absorbs bursts. The shared window also covers
// cold starts and parallel instances that serve the same client.
authRouter.use(['/auth/login', '/auth/register', '/auth/registration/request', '/auth/bootstrap-admin',
  '/auth/password-reset/request', '/auth/password-reset/verify', '/auth/password-reset/complete'], authLimiter, async (req, res, next) => {
  const sharedDeployment = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  if (req.method !== 'POST' || !sharedDeployment || !isDatabaseConfigured()) { next(); return; }
  try {
    await ensureDatabaseSchema();
    const { rows } = await getPool().query(`
      INSERT INTO app_auth_rate_windows(client_key, hits, expires_at)
      VALUES ($1, 1, now() + interval '15 minutes')
      ON CONFLICT (client_key) DO UPDATE SET
        hits = CASE WHEN app_auth_rate_windows.expires_at <= now() THEN 1 ELSE least(app_auth_rate_windows.hits + 1, 11) END,
        expires_at = CASE WHEN app_auth_rate_windows.expires_at <= now() THEN EXCLUDED.expires_at ELSE app_auth_rate_windows.expires_at END
      RETURNING hits, ceil(extract(epoch FROM expires_at - now()))::int AS retry`,
      [sessionHash(req.ip ?? req.socket.remoteAddress ?? 'unknown')]);
    if (rows[0].hits > 10) {
      res.setHeader('Retry-After', String(rows[0].retry));
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
      return;
    }
    await getPool().query('DELETE FROM app_auth_rate_windows WHERE expires_at <= now()');
    next();
  } catch {
    res.status(503).json({ error: 'Autenticação temporariamente indisponível.' });
  }
});

authRouter.get('/auth/status', async (_req, res) => {
  if (!isDatabaseConfigured()) {
    res.json({ configured: false, adminSetupRequired: false, supportEmail: normalizeEmail(process.env.SUPPORT_EMAIL) });
    return;
  }
  try {
    await ensureDatabaseSchema();
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '';
    const result = await getPool().query<{ admin_exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM app_users WHERE role = 'admin' AND email = $1) AS admin_exists",
      [adminEmail],
    );
    res.json({ configured: true, adminSetupRequired: !result.rows[0]?.admin_exists, supportEmail: normalizeEmail(process.env.SUPPORT_EMAIL) });
  } catch (error) {
    console.error('Erro ao consultar configuração de autenticação:');
    res.status(503).json({ error: 'Serviço temporariamente indisponível. Tente novamente em alguns minutos.' });
  }
});

authRouter.post('/auth/registration/request', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  const message = 'Se for possível criar uma conta com esse endereço, enviaremos um link de confirmação.';
  if (email === normalizeEmail(process.env.ADMIN_EMAIL)) {
    res.json({ message });
    return;
  }

  const token = randomBytes(32).toString('base64url');
  const tokenHash = sessionHash(token);
  try {
    const url = new URL(process.env.APP_URL ?? '');
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      throw new Error('Invalid application URL');
    }
    await ensureDatabaseSchema();
    const result = await getPool().query(
      `INSERT INTO app_registration_verifications (email, token_hash, expires_at)
       SELECT $1::text, $2::text, NOW() + interval '30 minutes'
       WHERE NOT EXISTS (SELECT 1 FROM app_users WHERE email = $1)
         AND NOT EXISTS (
           SELECT 1 FROM app_invitations WHERE email=$1 AND role IN ('designer','art_director')
             AND used_at IS NULL AND revoked_at IS NULL AND expires_at>NOW()
         )
       ON CONFLICT (email) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at
       WHERE app_registration_verifications.expires_at <= NOW() + interval '29 minutes'
       RETURNING email`,
      [email, tokenHash],
    );
    if (result.rowCount) {
      url.hash = new URLSearchParams({ confirmar: token, email }).toString();
      try {
        await sendMail(email, 'Confirme seu e-mail | BV Creative Hub',
          `Abra este link para confirmar seu e-mail e criar a senha da sua conta no BV Creative Hub:\n\n${url}\n\nO link vale por 30 minutos. Se você não solicitou o cadastro, ignore esta mensagem.`);
      } catch (error) {
        await getPool().query('DELETE FROM app_registration_verifications WHERE token_hash = $1', [tokenHash]).catch(() => undefined);
        throw error;
      }
    }
    res.json({ message });
  } catch (error) {
    console.error('Falha ao solicitar confirmação de cadastro:', { code: databaseErrorCode(error) });
    res.status(503).json({ error: 'Não foi possível enviar a confirmação. Tente novamente mais tarde.' });
  }
});

authRouter.post('/auth/register', async (req, res) => {
  const { name, email, password, invitationToken, registrationToken } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !validCredentials(name, email, password)) {
    res.status(400).json({ error: 'Informe nome, e-mail válido e senha de 12 a 128 caracteres.' });
    return;
  }
  if (normalizedEmail === normalizeEmail(process.env.ADMIN_EMAIL)) {
    res.status(403).json({ error: 'Este e-mail é reservado para a conta administrativa.' });
    return;
  }
  if (invitationToken === undefined) {
    if (typeof registrationToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(registrationToken)) {
      res.status(400).json({ error: 'Confirme seu e-mail pelo link enviado antes de criar a conta.' });
      return;
    }
    try {
      await ensureDatabaseSchema();
      const result = await getPool().query(
        `WITH verified AS (
           DELETE FROM app_registration_verifications
           WHERE email = $2 AND token_hash = $4 AND expires_at > NOW()
           RETURNING email
         )
         INSERT INTO app_users (name, email, role, password_hash)
         SELECT $1::text, verified.email, 'requester', $3::text FROM verified
         WHERE NOT EXISTS (
           SELECT 1 FROM app_invitations WHERE email=$2::text AND role IN ('designer','art_director')
             AND used_at IS NULL AND revoked_at IS NULL AND expires_at>NOW()
         )
         ON CONFLICT (email) DO NOTHING RETURNING id`,
        [name.trim(), normalizedEmail, await hashPassword(password), sessionHash(registrationToken)],
      );
      if (!result.rowCount) {
        res.status(409).json({ error: 'Link inválido, expirado ou já usado. Solicite um novo link ou faça login se já concluiu o cadastro.' });
        return;
      }
      logAuthEvent('register', 'success', { user_id: result.rows[0].id }, normalizedEmail);
      res.status(201).json({ message: 'Conta criada. Entre com seu e-mail e senha.' });
    } catch (error) {
      console.error('Erro ao cadastrar colaborador:', { code: databaseErrorCode(error) });
      res.status(503).json({ error: 'Não foi possível criar a conta agora. Tente novamente mais tarde.' });
    }
    return;
  }
  if (typeof invitationToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(invitationToken)) {
    res.status(400).json({ error: 'Convite inválido, expirado ou já utilizado.' });
    return;
  }
  let client: DatabaseClient | undefined;
  let failed = false;
  try {
    await ensureDatabaseSchema();
    const passwordHash = await hashPassword(password);
    client = await getPool().connect();
    await client.query('BEGIN');
    const invitation = await client.query(
      'SELECT * FROM app_invitations WHERE token_hash=$1 AND email=$2 AND expires_at>NOW() AND used_at IS NULL AND revoked_at IS NULL FOR UPDATE',
      [sessionHash(invitationToken), normalizedEmail],
    );
    if (!invitation.rows[0]) {
      await client.query('ROLLBACK');
      res.status(400).json({error:'Convite inválido, expirado ou já utilizado.'}); return;
    }
    await client.query("INSERT INTO app_users(name,email,role,password_hash) VALUES($1,$2,$3,$4)",[name.trim(),normalizedEmail,invitation.rows[0].role,passwordHash]);
    await client.query('UPDATE app_invitations SET used_at=NOW() WHERE id=$1',[invitation.rows[0].id]);
    await client.query('COMMIT');
    res.status(201).json({message:'Conta confirmada. Entre com seu e-mail e senha.'});
  } catch {
    failed = true;
    res.status(409).json({error:'Não foi possível aceitar o convite. Verifique se você já possui uma conta.'});
  } finally { client?.release(failed); }
});

authRouter.post('/auth/bootstrap-admin', async (req, res) => {
  const { name, email, password, bootstrapToken } = req.body ?? {};
  if (!validCredentials(name, email, password) || typeof bootstrapToken !== 'string') {
    logAuthEvent('bootstrap_admin_failed', 'failure', { reason: 'invalid_bootstrap_payload' });
    res.status(400).json({ error: 'Informe os dados da conta e a chave de configuração inicial.' });
    return;
  }
  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const expectedToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
  if (!expectedEmail || !expectedToken || expectedToken.length < 32) {
    logAuthEvent('bootstrap_admin_failed', 'failure', { reason: 'missing_server_bootstrap_config' });
    res.status(503).json({ error: 'A configuração inicial está indisponível. Contate a administração.' });
    return;
  }
  const normalizedEmail = normalizeEmail(email) ?? '';
  const supplied = Buffer.from(bootstrapToken);
  const expected = Buffer.from(expectedToken);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)
      || normalizedEmail !== expectedEmail) {
    logAuthEvent('bootstrap_admin_failed', 'warning', { reason: 'invalid_bootstrap_credentials' }, normalizedEmail || undefined);
    res.status(403).json({ error: 'E-mail administrativo ou chave inicial inválidos.' });
    return;
  }

  try {
    const result = await getPool().query<UserRow>(
      `INSERT INTO app_users (name, email, role, password_hash)
       VALUES ($1, $2, 'admin', $3)
       RETURNING id, name, email, role, password_hash`,
      [name.trim(), expectedEmail, await hashPassword(password)],
    );
    await createSession(result.rows[0].id, res);
    logAuthEvent('bootstrap_admin', 'success', { user_id: result.rows[0].id }, normalizedEmail);
    res.status(201).json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      logAuthEvent('bootstrap_admin_failed', 'warning', { reason: 'admin_already_exists' }, normalizedEmail);
      res.status(409).json({ error: 'A conta administrativa já foi criada.' });
      return;
    }
    console.error('Erro ao configurar conta administrativa:');
    logAuthEvent('bootstrap_admin_failed', 'failure', { reason: 'database_error' }, normalizedEmail);
    res.status(503).json({ error: 'Não foi possível criar a conta administrativa.' });
  }
});

authRouter.post('/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!validEmailAndPassword(email, password)) {
    logAuthEvent('login_failed', 'failure', { reason: 'invalid_email_or_password' });
    res.status(400).json({ error: 'Informe um e-mail válido e uma senha de ao menos 12 caracteres.' });
    return;
  }
  if (!isDatabaseConfigured()) {
    res.status(503).json({ error: 'Serviço temporariamente indisponível. Contate o suporte.' });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      logAuthEvent('login_failed', 'failure', { reason: 'invalid_email' });
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    const result = await getPool().query<UserRow>(
      `SELECT id, name, email, role, password_hash,
              ('/api/profile/photo/' || avatar_revision) AS avatar_url
       FROM app_users WHERE email = $1 AND active`,
      [normalizedEmail],
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      logAuthEvent('login_failed', 'warning', { reason: 'invalid_credentials' }, normalizedEmail);
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }
    await createSession(user.id, res);
    logAuthEvent('login', 'success', { user_id: user.id }, normalizedEmail);
    res.json({ user: publicUser(user) });
  } catch (error) {
    const code = databaseErrorCode(error);
    console.error('Erro ao autenticar conta:', { code });
    logAuthEvent('login_failed', 'failure', { reason: 'database_error', code }, normalizeEmail(email) ?? undefined);
    res.status(503).json({ error: 'Não foi possível acessar o serviço de autenticação.' });
  }
});

authRouter.post('/auth/password-reset/request', async (req, res) => {
  const { email } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    logAuthEvent('password_reset_requested', 'failure', { reason: 'invalid_email' });
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (!isDatabaseConfigured()) {
    res.status(503).json({ error: 'Serviço temporariamente indisponível. Contate o suporte.' });
    return;
  }
  try {
    const result = await getPool().query<{ id: string; email: string }>(
      'SELECT id, email FROM app_users WHERE email = $1 AND active',
      [normalizedEmail],
    );
    const user = result.rows[0];
    if (user) {
      const code = randomInt(100_000, 1_000_000).toString();
      const salt = randomBytes(16);
      const codeHash = await deriveKey(code, salt, 64);
      const pendingTokenHash = sessionHash(randomBytes(32).toString('base64url'));
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRY_MINUTES * 60 * 1000);
      await getPool().query(
        `INSERT INTO app_password_resets (user_id, token_hash, code_salt, code_hash, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id) DO UPDATE SET
           token_hash = EXCLUDED.token_hash,
           code_salt = EXCLUDED.code_salt,
           code_hash = EXCLUDED.code_hash,
           attempts = 0,
           expires_at = EXCLUDED.expires_at,
           code_verified_at = NULL,
           created_at = NOW()`,
        [user.id, pendingTokenHash, salt.toString('hex'), codeHash.toString('hex'), expiresAt],
      );

      try {
        const message = passwordResetEmail(code);
        await sendMail(user.email, message.subject, message.text, message.html);
      } catch (error) {
        const mailCodes = ['MAIL_NOT_CONFIGURED', 'INVALID_RECIPIENT', 'MAIL_REFRESH_TOKEN_INVALID',
          'MAIL_OAUTH_CLIENT_INVALID', 'MAIL_AUTH_FAILED', 'MAIL_SEND_FAILED'];
        const code = error instanceof Error && mailCodes.includes(error.message)
          ? error.message : databaseErrorCode(error);
        logAuthEvent('password_reset_failed', 'failure', { reason: 'mail_error', code }, normalizedEmail);
        try {
          await getPool().query('DELETE FROM app_password_resets WHERE user_id = $1 AND token_hash = $2', [user.id, pendingTokenHash]);
        } catch (cleanupError) {
          logAuthEvent('password_reset_failed', 'failure', {
            reason: 'reset_cleanup_error', code: databaseErrorCode(cleanupError),
          }, normalizedEmail);
        }
        res.status(503).json({ error: 'Não foi possível solicitar a redefinição de senha.' });
        return;
      }
    }

    logAuthEvent('password_reset_requested', 'success', { user_registered: Boolean(user) }, normalizedEmail);
    res.json({ message: 'Se o e-mail estiver cadastrado, enviaremos um código de redefinição em instantes.' });
  } catch (error) {
    logAuthEvent('password_reset_failed', 'failure', { reason: 'reset_storage_error', code: databaseErrorCode(error) }, normalizedEmail);
    res.status(503).json({ error: 'Não foi possível solicitar a redefinição de senha.' });
  }
});

authRouter.post('/auth/password-reset/verify', async (req, res) => {
  const { email, code } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    logAuthEvent('password_reset_failed', 'failure', { reason: 'invalid_reset_payload' });
    res.status(400).json({ error: 'Informe o e-mail e o código de seis dígitos.' });
    return;
  }

  let client: DatabaseClient | undefined;
  let discardClient = false;
  try {
    client = await getPool().connect();
    await client.query('BEGIN');
    const result = await client.query<{
      user_id: string;
      code_salt: string;
      code_hash: string;
    }>(
      `SELECT r.user_id, r.code_salt, r.code_hash
       FROM app_password_resets r
       JOIN app_users u ON u.id = r.user_id
       WHERE u.email = $1 AND u.active
         AND r.expires_at > NOW()
         AND r.code_verified_at IS NULL
         AND r.attempts < 5
       FOR UPDATE OF r`,
      [normalizedEmail],
    );
    const reset = result.rows[0];
    if (!reset) {
      await client.query('COMMIT');
      logAuthEvent('password_reset_failed', 'warning', { reason: 'invalid_or_expired_code' }, normalizedEmail);
      res.status(400).json({ error: 'Código inválido ou expirado. Solicite um novo código.' });
      return;
    }

    const expected = Buffer.from(reset.code_hash, 'hex');
    const actual = await deriveKey(code, Buffer.from(reset.code_salt, 'hex'), expected.length);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      await client.query(
        'UPDATE app_password_resets SET attempts = attempts + 1 WHERE user_id = $1',
        [reset.user_id],
      );
      await client.query('COMMIT');
      logAuthEvent('password_reset_failed', 'warning', { reason: 'code_mismatch' }, normalizedEmail);
      res.status(400).json({ error: 'Código inválido ou expirado. Solicite um novo código.' });
      return;
    }

    const resetToken = randomBytes(32).toString('base64url');
    await client.query(
      'UPDATE app_password_resets SET token_hash = $2, code_verified_at = NOW() WHERE user_id = $1',
      [reset.user_id, sessionHash(resetToken)],
    );
    await client.query('COMMIT');
    logAuthEvent('password_reset_verified', 'success', { user_id: reset.user_id }, normalizedEmail);
    res.json({ resetToken });
  } catch (error) {
    // Closing the connection also rolls back any open transaction.
    discardClient = true;
    console.error('Erro ao validar código de redefinição:');
    logAuthEvent('password_reset_failed', 'failure', { reason: 'verification_error' }, normalizedEmail);
    res.status(503).json({ error: 'Não foi possível validar o código.' });
  } finally {
    client?.release(discardClient);
  }
});

authRouter.post('/auth/password-reset/complete', async (req, res) => {
  const { resetToken, password } = req.body ?? {};
  if (typeof resetToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(resetToken)
      || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    logAuthEvent('password_reset_failed', 'failure', { reason: 'invalid_reset_token_or_password' });
    res.status(400).json({ error: 'Use um código válido e uma senha de 12 a 128 caracteres.' });
    return;
  }

  let client: DatabaseClient | undefined;
  let discardClient = false;
  try {
    client = await getPool().connect();
    await client.query('BEGIN');
    const result = await client.query<{ user_id: string }>(
      `SELECT user_id
       FROM app_password_resets
       WHERE token_hash = $1 AND expires_at > NOW() AND code_verified_at IS NOT NULL
       FOR UPDATE`,
      [sessionHash(resetToken)],
    );
    const reset = result.rows[0];
    if (!reset) {
      await client.query('COMMIT');
      logAuthEvent('password_reset_failed', 'warning', { reason: 'reset_token_expired_or_used' });
      res.status(400).json({ error: 'A solicitação expirou ou já foi utilizada. Solicite um novo código.' });
      return;
    }

    await client.query('UPDATE app_users SET password_hash = $2 WHERE id = $1 AND active', [
      reset.user_id,
      await hashPassword(password),
    ]);
    await client.query('DELETE FROM app_sessions WHERE user_id = $1', [reset.user_id]);
    await client.query('DELETE FROM app_password_resets WHERE user_id = $1', [reset.user_id]);
    await client.query('COMMIT');
    logAuthEvent('password_reset_completed', 'success', { user_id: reset.user_id });
    res.json({ message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    discardClient = true;
    console.error('Erro ao redefinir senha:');
    logAuthEvent('password_reset_failed', 'failure', { reason: 'database_error' });
    res.status(503).json({ error: 'Não foi possível redefinir a senha.' });
  } finally {
    client?.release(discardClient);
  }
});

authRouter.get('/auth/me', requireUser, async (req: AuthenticatedRequest, res) => {
  try {
    await ensureDatabaseSchema();
    const result = await getPool().query<{ avatar_url: string | null }>(
      "SELECT ('/api/profile/photo/' || avatar_revision) AS avatar_url FROM app_users WHERE id=$1",
      [req.user!.id],
    );
    res.json({ user: { ...req.user, avatar_url: result.rows[0]?.avatar_url ?? null } });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar o perfil.' });
  }
});

authRouter.post('/auth/logout', requireUser, async (req: AuthenticatedRequest, res) => {
  try {
    const token = readSessionCookie(req);
    if (token) {
      await getPool().query('DELETE FROM app_sessions WHERE token_hash = $1', [sessionHash(token)]);
      logAuthEvent('logout', 'success', { user_id: req.user?.id }, req.user?.email);
    }
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    res.status(204).end();
  } catch (error) {
    console.error('Erro ao encerrar sessão:');
    res.status(503).json({ error: 'Não foi possível encerrar a sessão.' });
  }
});

export { canAccessAdmin, requireUser, requireAdmin };
