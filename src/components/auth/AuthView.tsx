import React, { useState } from 'react';
import { ArrowLeft, CircleAlert, CircleCheck, Eye, EyeOff, KeyRound, LockKeyhole, Moon, Sun, UserPlus } from 'lucide-react';
import { Button } from '../ui/Button';

type AuthMode = 'login' | 'register' | 'confirm-register' | 'invite-register' | 'admin' | 'forgot' | 'verify-code' | 'reset-password';

interface AuthViewProps {
  configured: boolean;
  supportEmail?: string;
  adminSetupRequired: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRequestRegistration: (email: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string, tokens: { invitationToken?: string; registrationToken?: string }) => Promise<void>;
  onBootstrapAdmin: (name: string, email: string, password: string, token: string) => Promise<void>;
  onRequestPasswordReset: (email: string) => Promise<void>;
  onVerifyPasswordResetCode: (email: string, code: string) => Promise<string>;
  onCompletePasswordReset: (resetToken: string, password: string) => Promise<void>;
}

export const AuthView: React.FC<AuthViewProps> = ({
  configured,
  supportEmail,
  adminSetupRequired,
  error,
  theme,
  onToggleTheme,
  onLogin,
  onRegister,
  onRequestRegistration,
  onBootstrapAdmin,
  onRequestPasswordReset,
  onVerifyPasswordResetCode,
  onCompletePasswordReset,
}) => {
  const [registrationLink] = useState(() => new URLSearchParams(location.hash.slice(1)));
  const [mode, setMode] = useState<AuthMode>(() => {
    if (registrationLink.has('invitation')) return 'invite-register';
    if (registrationLink.has('confirmar')) return 'confirm-register';
    if (adminSetupRequired) return 'admin';
    return new URLSearchParams(location.search).get('acesso') === 'cadastro' ? 'register' : 'login';
  });
  React.useEffect(() => {
    if (registrationLink.has('invitation')) history.replaceState(null, '', location.pathname);
  }, [registrationLink]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(registrationLink.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMismatch, setPasswordMismatch] = useState(false);
  const confirmationInput = React.useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isRecovery = mode === 'forgot' || mode === 'verify-code' || mode === 'reset-password';
  const isRegistration = mode === 'confirm-register' || mode === 'invite-register';
  const fixedEmail = mode === 'verify-code' || mode === 'confirm-register';
  const requiresConfirmation = isRegistration || mode === 'reset-password';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setNotice(null);
    if (requiresConfirmation && password !== confirmPassword) {
      setPasswordMismatch(true);
      confirmationInput.current?.focus();
      return;
    }
    setPasswordMismatch(false);
    setIsSubmitting(true);
    try {
      if (mode === 'admin') {
        await onBootstrapAdmin(name, email, password, bootstrapToken);
      } else if (mode === 'register') {
        await onRequestRegistration(email);
        setNotice('Se for possível criar uma conta com esse endereço, enviaremos um link de confirmação. Abra o link para escolher sua senha.');
      } else if (isRegistration) {
        const tokens = mode === 'invite-register'
          ? { invitationToken: registrationLink.get('invitation') ?? '' }
          : { registrationToken: registrationLink.get('confirmar') ?? '' };
        await onRegister(name, email, password, tokens);
        changeMode('login');
        setNotice('Conta criada. Entre com seu e-mail e senha.');
      } else if (mode === 'login') {
        await onLogin(email, password);
      } else if (mode === 'forgot') {
        await onRequestPasswordReset(email);
        setMode('verify-code');
        setNotice('Se o e-mail estiver cadastrado, enviaremos um código de redefinição em instantes.');
      } else if (mode === 'verify-code') {
        const verifiedToken = await onVerifyPasswordResetCode(email, code);
        setResetToken(verifiedToken);
        setMode('reset-password');
      } else {
        await onCompletePasswordReset(resetToken, password);
        changeMode('login');
        setNotice('Senha redefinida com sucesso. Faça login com sua nova senha.');
      }
    } catch (submitFailure) {
      setSubmitError(submitFailure instanceof Error ? submitFailure.message : 'Não foi possível concluir a solicitação.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeMode = (nextMode: AuthMode) => {
    if (mode === 'confirm-register' && nextMode !== mode) history.replaceState(null, '', `${location.pathname}?acesso=1`);
    setMode(nextMode);
    setSubmitError(null);
    setNotice(null);
    setPassword('');
    setShowPassword(false);
    setConfirmPassword('');
    setPasswordMismatch(false);
    setCode('');
    setResetToken('');
  };

  const title = mode === 'forgot'
    ? 'Esqueceu a senha?'
    : mode === 'verify-code'
      ? 'Verifique seu e-mail'
      : mode === 'reset-password'
        ? 'Crie uma nova senha'
        : isRegistration ? 'Criar conta' : mode === 'register' ? 'Confirme seu e-mail' : mode === 'admin' ? 'Configurar conta administrativa' : 'Acesse sua conta';
  const description = mode === 'admin'
    ? 'Preencha os dados da primeira pessoa administradora do Hub.'
    : mode === 'register'
      ? 'Informe seu e-mail para receber o link de confirmação.'
      : isRegistration
      ? 'Informe seu nome, e-mail e uma senha para acessar o BV Creative Hub.'
      : mode === 'login'
        ? 'Solicite materiais criativos e acompanhe prazos e aprovações em um só lugar.'
        : mode === 'forgot'
          ? 'Informe o e-mail cadastrado para receber um código de redefinição.'
          : mode === 'verify-code'
            ? 'Digite o código de seis dígitos enviado para seu e-mail.'
            : 'Escolha uma senha nova para sua conta.';
  const fieldClassName = 'hub-field mt-1.5 min-h-11 w-full rounded-xl border px-3 py-2.5 text-base sm:text-sm';
  const labelClassName = 'block text-sm font-semibold';
  const muted = 'text-[var(--bv-text-muted)]';
  const cardLink = 'rounded font-semibold text-[var(--bv-link)] underline-offset-4 hover:underline';

  return (
    <div className="hub-auth flex min-h-dvh flex-col bg-[var(--bv-bg)]">
      <header className="flex min-h-16 items-center justify-between gap-3 bg-[var(--bv-blue)] px-4 py-2 text-white sm:px-8">
        <a href="/" className="flex min-h-11 items-center gap-2 rounded font-bold tracking-tight focus-visible:outline-white" aria-label="BV Creative Hub, início">
          <img src="/assets/bv-mark.png" alt="" width="32" height="32" className="size-8 object-contain" />
          Creative Hub
        </a>
        <button
          type="button"
          onClick={onToggleTheme}
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-white/35 transition-colors hover:bg-white/10 focus-visible:outline-white"
          aria-label="Alternar tema claro e escuro"
          title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
        >
          {theme === 'dark' ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}
        </button>
      </header>
      <main className="mx-auto grid w-full max-w-lg flex-1 content-center px-4 py-7 sm:py-12">
        <section className="rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-surface)] p-5 shadow-sm sm:p-8" aria-labelledby="auth-title">
          <div aria-hidden="true" className="mb-4 grid size-11 place-items-center rounded-xl bg-[var(--bv-selection)] text-[var(--bv-link)]">
            {isRecovery ? <KeyRound size={21} /> : mode === 'admin' || mode === 'login' ? <LockKeyhole size={21} /> : <UserPlus size={21} />}
          </div>
          <h1 id="auth-title" className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className={`mt-2 text-sm leading-relaxed ${muted}`}>{description}</p>

          {!configured && (
            <div role="alert" className="mt-6 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              <p>O serviço está temporariamente indisponível. Tente novamente em alguns minutos.</p>
            </div>
          )}

          {(error || submitError) && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              <p>{submitError || error}</p>
            </div>
          )}
          {notice && (
            <div role="status" className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
              <p>{notice}</p>
            </div>
          )}

          {configured && (
            <>
              <form onSubmit={submit} className="mt-6 space-y-4">
                {(isRegistration || mode === 'admin') && (
                  <label className={labelClassName}>
                    Nome completo
                    <input required minLength={2} maxLength={150} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className={fieldClassName} />
                  </label>
                )}

                {mode !== 'reset-password' && (
                  <label className={labelClassName}>
                    E-mail
                    <input
                      required
                      type="email"
                      autoComplete={mode === 'login' ? 'username' : 'email'}
                      readOnly={fixedEmail}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={`${fieldClassName} ${fixedEmail ? 'opacity-75' : ''}`}
                    />
                  </label>
                )}

                {mode === 'verify-code' && (
                  <label className={labelClassName}>
                    Código de verificação
                    <input required inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className={fieldClassName} />
                  </label>
                )}

                {(mode === 'login' || isRegistration || mode === 'admin' || mode === 'reset-password') && (
                  <div>
                    <label htmlFor="auth-password" className={labelClassName}>{mode === 'reset-password' ? 'Nova senha' : 'Senha'}</label>
                    <div className="relative">
                      <input id="auth-password" required type={showPassword ? 'text' : 'password'} minLength={12} maxLength={128}
                        aria-describedby={mode === 'login' ? undefined : 'auth-password-hint'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password}
                        onChange={(event) => { setPassword(event.target.value); setPasswordMismatch(false); }} className={`${fieldClassName} pr-12`} />
                      <button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        onClick={() => setShowPassword(visible => !visible)}
                        className={`absolute inset-y-0 right-0 mt-1.5 grid w-11 place-items-center rounded-r-xl ${muted}`}>
                        {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                      </button>
                    </div>
                    {mode !== 'login' && <p id="auth-password-hint" className={`mt-1 text-xs ${muted}`}>Use pelo menos 12 caracteres.</p>}
                    {mode === 'login' && <button type="button" disabled={isSubmitting}
                      className={`mt-2 py-1 text-sm ${cardLink}`} onClick={() => changeMode('forgot')}>Esqueceu a senha?</button>}
                  </div>
                )}

                {requiresConfirmation && (
                  <div>
                    <label htmlFor="auth-confirm-password" className={labelClassName}>
                      {mode === 'reset-password' ? 'Confirme a nova senha' : 'Confirme a senha'}
                    </label>
                    <input ref={confirmationInput} id="auth-confirm-password" required type="password" minLength={12} maxLength={128}
                      autoComplete="new-password" value={confirmPassword} aria-invalid={passwordMismatch}
                      aria-describedby={passwordMismatch ? 'auth-confirm-password-error' : undefined}
                      onChange={(event) => { setConfirmPassword(event.target.value); setPasswordMismatch(false); }}
                      className={`${fieldClassName} aria-invalid:border-rose-400`} />
                    {passwordMismatch && <p role="alert" id="auth-confirm-password-error"
                      className="mt-1 text-xs font-medium text-rose-800 dark:text-rose-200">As senhas não coincidem.</p>}
                  </div>
                )}

                {mode === 'admin' && (
                  <label className={labelClassName}>
                    Chave de configuração inicial
                    <input required type="password" autoComplete="off" value={bootstrapToken} onChange={(event) => setBootstrapToken(event.target.value)} className={fieldClassName} />
                    <span className={`mt-1 block text-xs font-normal ${muted}`}>Use a chave de configuração inicial fornecida pela administração.</span>
                  </label>
                )}

                <Button type="submit" variant="accent" loading={isSubmitting} className="min-h-11 w-full">
                  {isSubmitting
                    ? 'Aguarde...'
                    : mode === 'admin'
                      ? 'Criar conta administrativa'
                      : mode === 'register'
                        ? 'Enviar link de confirmação'
                        : isRegistration
                        ? 'Criar conta'
                        : mode === 'login'
                          ? 'Entrar'
                          : mode === 'forgot'
                            ? 'Enviar código'
                            : mode === 'verify-code'
                              ? 'Validar código'
                              : 'Redefinir senha'}
                </Button>
              </form>

              {!adminSetupRequired && (
                <div className={`mt-5 text-sm ${muted}`}>
                  {mode === 'login' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bv-card-subtle)] px-3 py-2">
                      <p>Ainda não tem conta?</p>
                      <button type="button" disabled={isSubmitting} onClick={() => changeMode('register')} className={`${cardLink} min-h-9`}>Criar conta</button>
                    </div>
                  )}
                  {(isRegistration || mode === 'register') && (
                    <span>
                      Já tem uma conta?{' '}
                      <button type="button" disabled={isSubmitting} className={cardLink} onClick={() => changeMode('login')}>Fazer login</button>
                    </span>
                  )}
                  {mode === 'confirm-register' && (
                    <button type="button" disabled={isSubmitting} className={`ml-3 ${cardLink}`}
                      onClick={() => changeMode('register')}>Pedir novo link</button>
                  )}
                  {isRecovery && (
                    <button
                      type="button" disabled={isSubmitting} className={`inline-flex items-center gap-1 ${cardLink}`}
                      onClick={() => changeMode(mode === 'verify-code' ? 'forgot' : 'login')}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      {mode === 'verify-code' ? 'Usar outro e-mail' : 'Voltar para o login'}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          <nav aria-label="Informações legais" className={`mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--bv-border)] pt-4 text-xs ${muted}`}>
            <a className="underline-offset-4 hover:underline" href="/politica-de-privacidade">Privacidade</a>
            <a className="underline-offset-4 hover:underline" href="/termos-de-servico">Termos de serviço</a>
            {supportEmail && <a className="underline-offset-4 hover:underline" href={`mailto:${supportEmail}`}>Suporte</a>}
          </nav>
        </section>
      </main>
    </div>
  );
};
