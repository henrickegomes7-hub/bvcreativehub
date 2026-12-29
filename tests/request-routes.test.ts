import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { apiRouter } from '../backend/routes.js';
import { getPool } from '../backend/database.js';
import { sessionHash } from '../backend/auth.js';
import { formatRequestCode } from '../backend/requestsRoutes.js';

const app = express();
app.use(express.json(), apiRouter);
let server: ReturnType<typeof app.listen>;
let origin: string;
const previousDatabaseUrl = process.env.DATABASE_URL;

before(async () => {
  process.env.DATABASE_URL = 'postgres://localhost/test';
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await getPool().end();
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
});

test('database pool handles unexpected disconnects from idle and checked-out clients', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const pool = getPool();
  const client = new EventEmitter();
  const disconnected = Object.assign(new Error('Connection terminated by administrator'), { code: '57P01' });

  pool.emit('error', disconnected);
  pool.emit('acquire', client);
  client.emit('error', disconnected);
  pool.emit('release', null, client);

  assert.equal(client.listenerCount('error'), 0);
  assert.deepEqual(warn.mock.calls.map(({ arguments: args }) => args[1]), [
    { code: '57P01' },
    { code: '57P01' },
  ]);
});

test('portal publication management authenticates before authorizing and preferences only update self', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', name: 'Ana', email: 'ana@example.test' };
  let updateCount = 0;
  t.mock.method(getPool(), 'query', async (sql: string, params: unknown[]) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    assert.match(sql, /UPDATE app_users SET portal_theme/);
    assert.deepEqual(params, [user.id, 'light']);
    updateCount++;
    return { rowCount: 1, rows: [] };
  });
  assert.equal((await fetch(origin + '/admin/portal-content')).status, 401);
  const headers = { cookie: 'bv_hub_session=test-session', 'content-type': 'application/json' };
  assert.equal((await fetch(origin + '/admin/portal-content', { headers })).status, 403);
  assert.equal((await fetch(origin + '/admin/portal-content', { headers, method: 'PUT', body: '{}' })).status, 403);
  const change = (body: object) => fetch(origin + '/portal/preferences', { headers, method: 'PUT', body: JSON.stringify(body) });
  assert.equal((await change({ theme: 'unknown' })).status, 400);
  const response = await change({ theme: 'light', user_id: 'another-user', role: 'admin' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { theme: 'light' });
  assert.equal(updateCount, 1);
});

test('request codes keep the entire database sequence and at least three digits', () => {
  for (const [sequence, suffix] of [['1', '001'], ['999', '999'], ['1000', '1000'], ['9007199254740993', '9007199254740993']]) {
    assert.equal(formatRequestCode('2026', sequence), `BV-2026-${suffix}`);
  }
});

test('personal pending requests require a session and return a bounded page for the signed-in role', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'designer', name: 'Ana', email: 'ana@gmail.com' };
  const rows = Array.from({ length: 7 }, (_, index) => ({ data: { id: String(index) }, total: 13 }));
  const query = t.mock.method(getPool(), 'query', async (sql: string, params: unknown[]) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    assert.deepEqual(params, [false, user.id, user.role, 7, 6]);
    return { rows };
  });
  const url = `${origin}/requests/my-pending`;
  assert.equal((await fetch(url)).status, 401);
  const headers = { cookie: 'bv_hub_session=test-session' };
  const response = await fetch(`${url}?page=1`, { headers });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { requests: rows.slice(0, 6).map(row => row.data), hasMore: true, total: 13 });
  assert.equal((await fetch(url + '?category=invalid', { headers })).status, 400);
  assert.equal((await fetch(`${url}?page=-1`, { headers })).status, 400);
  assert.equal(query.mock.calls.filter(call => !String(call.arguments[0]).includes('FROM app_sessions')).length, 1);
});

test('changing the configured administrator revokes listing and commenting for the prior admin session', async t => {
  const previousEmail = process.env.ADMIN_EMAIL;
  t.after(() => {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
  });
  const user = { id: 'account-1', role: 'admin', name: 'Ana', email: 'ana@gmail.com' };
  t.mock.method(getPool(), 'query', async (sql:string) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    if (sql.includes('COUNT(*)')) return { rows: [{total:0}] };
    return {rows:[]};
  });
  const headers = { cookie:'bv_hub_session=test-session','content-type':'application/json' };
  process.env.ADMIN_EMAIL=user.email;
  assert.equal((await fetch(origin+'/requests',{headers})).status,200);
  process.env.ADMIN_EMAIL='nova@gmail.com';
  assert.equal((await fetch(origin+'/requests',{headers})).status,403);
  assert.equal((await fetch(origin+'/requests/00000000-0000-4000-8000-000000000001/comments',{method:'POST',headers,body:JSON.stringify({content:'Revisado'})})).status,403);
});

test('admin notifications persist new requests in the notification list', async t => {
  const previousEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'admin@example.invalid';
  t.after(() => {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
  });
  const admin = { id: '00000000-0000-4000-8000-000000000001', role: 'admin', name: 'Admin', email: 'admin@example.invalid' };
  const notification = {
    id: '00000000-0000-4000-8000-000000000002',
    request_id: '00000000-0000-4000-8000-000000000003',
    request_code: 'BV-2026-101',
    created_at: '2026-12-03T14:00:00.000Z',
    message: 'Mariana enviou: Campanha de Natal',
    type: 'new_request',
    title: 'Nova solicitação recebida',
    read: false,
  };
  const query = t.mock.method(getPool(), 'query', async (sql: string) => {
    if (sql.includes('FROM app_sessions')) return { rows: [admin] };
    if (sql.includes('INSERT INTO app_notifications')) return { rowCount: 0 };
    if (sql.startsWith('UPDATE app_notifications')) return { rowCount: 1 };
    assert.match(sql, /FROM app_notifications/);
    assert.match(sql, /ORDER BY n\.created_at DESC/);
    return { rows: [notification] };
  });
  const response = await fetch(origin + '/requests/notifications', {
    headers: { cookie: 'bv_hub_session=admin-notifications-session' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    notifications: [{
      ...notification,
    }],
  });
  const markedRead = await fetch(`${origin}/requests/notifications/${notification.id}/read`, {
    method: 'POST',
    headers: { cookie: 'bv_hub_session=admin-notifications-session' },
  });
  assert.equal(markedRead.status, 204);
  assert.match(String(query.mock.calls.at(-1)?.arguments[0]), /WHERE id=\$1 AND user_id=\$2/);
  assert.equal(query.mock.callCount(), 5);
});

test('admin account updates reject role escalation and revoke sessions after a valid change', async t => {
  const previousEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'admin@example.invalid';
  t.after(() => {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
  });
  const admin = { id: '00000000-0000-4000-8000-000000000001', role: 'admin', name: 'Admin', email: 'admin@example.invalid' };
  const userId = '00000000-0000-4000-8000-000000000002';
  t.mock.method(getPool(), 'query', async (sql: string) => {
    assert.match(sql, /FROM app_sessions/);
    return { rows: [admin] };
  });
  const statements: string[] = [];
  const connect = t.mock.method(getPool(), 'connect', async () => ({
    query: async (sql: string) => {
      statements.push(sql);
      if (sql.startsWith('UPDATE app_users')) {
        return { rows: [{ id: userId, name: 'Mariana', email: 'mariana@example.invalid', role: 'designer', active: false }] };
      }
      return { rows: [] };
    },
    release: () => {},
  }));
  const headers = { cookie: 'bv_hub_session=admin-update-session', 'content-type': 'application/json' };
  const url = `${origin}/users/${userId}`;
  assert.equal((await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ role: 'admin', active: true }) })).status, 400);
  assert.equal(connect.mock.callCount(), 0);
  const updated = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ role: 'designer', active: false }) });
  assert.equal(updated.status, 200);
  assert.deepEqual((await updated.json()).user, {
    id: userId, name: 'Mariana', email: 'mariana@example.invalid', role: 'designer', active: false,
  });
  assert.ok(statements.some(sql => sql.includes('DELETE FROM app_sessions')));
  assert.ok(statements.some(sql => sql.includes('DELETE FROM app_password_resets')));
});

test('file uploads reject a mismatched declared media type before storage', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', name: 'Ana', email: 'ana@example.invalid' };
  t.mock.method(getPool(), 'query', async () => ({ rows: [user] }));
  const response = await fetch(`${origin}/requests/00000000-0000-4000-8000-000000000002/files`, {
    method: 'POST',
    headers: {
      cookie: 'bv_hub_session=file-upload-session',
      'content-type': 'application/octet-stream',
      'x-file-name': encodeURIComponent('brief.pdf'),
      'x-file-type': 'image/png',
    },
    body: Buffer.from('%PDF-1.7 test'),
  });
  assert.equal(response.status, 400);
});

test('password reset separates a rejected Gmail token from a storage failure', async t => {
  for (const name of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL']) {
    const previous = process.env[name];
    process.env[name] = 'test-only';
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const request = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    error: 'invalid_grant', error_description: 'must not be logged',
  }, { status: 400 }));
  const query = t.mock.method(getPool(), 'query', async () => ({
    rows: [{ id: 'test-user', email: 'test@example.invalid' }],
  }));
  const warn = t.mock.method(console, 'warn', () => {});
  const body = JSON.stringify({ email: 'test@example.invalid' });
  const options = { method: 'POST', headers: { 'content-type': 'application/json' }, body };
  const url = origin + '/auth/password-reset/request';

  assert.equal((await request(url, options)).status, 503);
  assert.match(String(query.mock.calls.at(-1)?.arguments[0]), /DELETE FROM app_password_resets/);
  assert.deepEqual(JSON.parse(String(warn.mock.calls[0].arguments[0])).details, {
    reason: 'mail_error', code: 'MAIL_REFRESH_TOKEN_INVALID',
  });

  query.mock.mockImplementationOnce(async () => {
    throw Object.assign(new Error('storage unavailable'), { code: '57P01' });
  });
  assert.equal((await request(url, options)).status, 503);
  assert.deepEqual(JSON.parse(String(warn.mock.calls[1].arguments[0])).details, {
    reason: 'reset_storage_error', code: '57P01',
  });
});

for (const [route, body] of Object.entries({
  verify: { email: 'ana@gmail.com', code: '123456' },
  complete: { resetToken: 'A'.repeat(43), password: 'test-password-123' },
})) {
  test(`password reset ${route} responds with 503 when the pool cannot connect`, async t => {
    const connect = t.mock.method(getPool(), 'connect', async () => { throw new Error('Pool unavailable'); });
    t.mock.method(console, 'error', () => {});
    t.mock.method(console, 'warn', () => {});
    const response = await fetch(`${origin}/auth/password-reset/${route}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3000),
    });
    assert.equal(connect.mock.callCount(), 1);
    assert.equal(response.status, 503);
    assert.equal(typeof (await response.json()).error, 'string');
  });
}

test('authentication status retries schema initialization after a connection failure', async t => {
  const release = t.mock.fn();
  const query = t.mock.fn(async () => ({ rowCount: 1 }));
  const client = { query, release };
  const connect = t.mock.method(getPool(), 'connect', async () => client);
  connect.mock.mockImplementationOnce(async () => { throw new Error('Pool unavailable'); });
  t.mock.method(getPool(), 'query', async () => ({ rows: [{ admin_exists: true }] }));
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});

  const statusUrl = `${origin}/auth/status`;
  assert.equal((await fetch(statusUrl)).status, 503);
  const recovered = await fetch(statusUrl);
  assert.equal(recovered.status, 200);
  assert.equal((await recovered.json()).adminSetupRequired, false);
  assert.equal(connect.mock.callCount(), 2);
  assert.equal(release.mock.callCount(), 1);
});

test('self-registration requires a single-use token sent to the same email address', async t => {
  const config = {
    APP_URL: 'https://hub.example.invalid',
    GMAIL_CLIENT_ID: 'test-only', GMAIL_CLIENT_SECRET: 'test-only',
    GMAIL_REFRESH_TOKEN: 'test-only', GMAIL_SENDER_EMAIL: 'sender@example.invalid',
  };
  for (const [name, value] of Object.entries(config)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const sendRequest = globalThis.fetch;
  let link: URL | undefined;
  t.mock.method(globalThis, 'fetch', async (target: string, options?: RequestInit) => {
    if (target.includes('oauth2.googleapis.com')) return Response.json({ access_token: 'test-only' });
    const raw = JSON.parse(String(options?.body)).raw;
    const mime = Buffer.from(raw, 'base64url').toString('utf8');
    const text = Buffer.from(mime.split('\r\n\r\n')[1], 'base64').toString('utf8');
    const confirmationUrl = text.split('\n\n')[1];
    link = new URL(confirmationUrl);
    return Response.json({});
  });
  let pending: { email: string; hash: string } | undefined;
  const query = t.mock.method(getPool(), 'query', async (sql: string, args: string[]) => {
    if (sql.startsWith('INSERT INTO app_registration_verifications')) {
      pending = { email: args[0], hash: args[1] };
      return { rowCount: 1 };
    }
    assert.match(sql, /DELETE FROM app_registration_verifications/);
    assert.match(sql, /expires_at > NOW\(\)/);
    if (!pending || pending.email !== args[1] || pending.hash !== args[3]) return { rowCount: 0 };
    pending = undefined;
    return { rowCount: 1, rows: [{ id: 'new-user' }] };
  });
  const post = (path: string, body: object) => sendRequest(origin + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const details = { name: 'Pessoa Teste', email: 'person@example.invalid', password: 'sample-password-only' };
  assert.equal((await post('/auth/register', details)).status, 400);
  assert.equal(query.mock.callCount(), 0);
  assert.equal((await post('/auth/registration/request', { email: details.email })).status, 200);
  assert.ok(link);
  assert.equal(link.origin, config.APP_URL);
  const registrationToken = new URLSearchParams(link.hash.slice(1)).get('confirmar');
  assert.ok(registrationToken);
  assert.equal(pending?.hash, sessionHash(registrationToken));
  assert.equal((await post('/auth/register', { ...details, email: 'another@example.invalid', registrationToken })).status, 409);
  assert.equal((await post('/auth/register', { ...details, registrationToken })).status, 201);
  assert.equal((await post('/auth/register', { ...details, registrationToken })).status, 409);
});

test('request details reject an unrelated account and a disabled session', async t => {
  const owner = '00000000-0000-4000-8000-000000000001';
  const supervisor = '00000000-0000-4000-8000-000000000002';
  const demand = '00000000-0000-4000-8000-000000000003';
  let assigned = false;
  let disabled = false;
  t.mock.method(getPool(), 'query', async (sql: string, args: unknown[]) => {
    if (sql.includes('FROM app_sessions')) {
      assert.match(sql, /u\.active/);
      const isSupervisor = args[0] === sessionHash('supervisor-session');
      if (isSupervisor && disabled) return { rows: [] };
      return { rows: [{ id: isSupervisor ? supervisor : owner, role: isSupervisor ? 'art_director' : 'requester' }] };
    }
    if (sql.includes('FROM request_events')) return { rows: [] };
    assert.match(sql, /requester_id=\$2::uuid/);
    assert.match(sql, /data->>'approver_id'/);
    assert.equal(args[0], false);
    assert.equal(args[3], demand);
    const canRead = args[1] === owner || (assigned && args[1] === supervisor && args[2] === 'art_director');
    return { rows: canRead ? [{ data: { id: demand } }] : [] };
  });
  const get = (session: string) => fetch(origin + '/requests/' + demand, {
    headers: { cookie: 'bv_hub_session=' + session },
  });
  assert.equal((await get('owner-session')).status, 200);
  assert.equal((await get('supervisor-session')).status, 404);
  assigned = true;
  assert.equal((await get('supervisor-session')).status, 200);
  disabled = true;
  assert.equal((await get('supervisor-session')).status, 401);
});

test('deadline alerts and filtered queues use session scope and omit completed and archived requests', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', email: 'test@example.org' };
  const headers = { cookie: 'bv_hub_session=deadline-test' };
  const queries: { sql: string; params: string[] }[] = [];
  t.mock.method(getPool(), 'query', async (sql: string, params: string[]) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    queries.push({ sql, params: [...params] });
    if (sql.includes('AS overdue')) return { rows: [{ due: 2, overdue: 1 }] };
    return { rows: sql.includes('AS total') ? [{ total: 0 }] : [] };
  });
  const url = origin + '/requests/deadline-alerts';
  assert.equal((await fetch(url)).status, 401);
  assert.deepEqual(await (await fetch(url, { headers })).json(), { due: 2, overdue: 1 });
  for (const attention of ['due', 'overdue']) {
    const result = await fetch(origin + '/requests?archived=true&attention=' + attention, { headers });
    assert.equal(result.status, 200);
  }
  assert.equal(queries.length, 5);
  for (const { sql, params } of queries) {
    assert.deepEqual(params.slice(0, 3), [false, user.id, user.role]);
    assert.ok(sql.includes('requester_id=$2'));
    assert.ok(sql.includes("data->>'archived_at' IS NULL"));
    assert.ok(sql.includes("data->>'status' <> 'approved'"));
    if (sql.includes('BETWEEN')) assert.equal(Date.parse(params[4]) - Date.parse(params[3]), 36 * 3600000);
    else assert.ok(sql.includes('< $4::timestamptz'));
  }
});

test('batch delegation rejects a stale assignment, a completed request and non-admin users', async t => {
  const prior = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'admin@example.invalid';
  t.after(() => {
    if (prior === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = prior;
  });
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'admin', email: process.env.ADMIN_EMAIL };
  const data = { status: 'in_progress', assignee_id: user.id };
  const statements: string[] = [];
  t.mock.method(getPool(), 'query', async () => ({ rows: [user] }));
  t.mock.method(getPool(), 'connect', async () => ({
    release() {},
    async query(sql: string) {
      statements.push(sql);
      return { rows: [{ data }] };
    },
  }));
  const patch = (action: string) => fetch(origin + '/requests/00000000-0000-4000-8000-000000000002/' + action, {
    method: 'PATCH', headers: { cookie: 'bv_hub_session=delegation-test', 'content-type': 'application/json' },
    body: JSON.stringify({ expected: null, [action + 'Id']: user.id }),
  });
  assert.equal((await patch('assignee')).status, 409);
  data.status = 'approved';
  assert.equal((await patch('approver')).status, 409);
  user.role = 'requester';
  assert.equal((await patch('assignee')).status, 403);
  assert.equal(statements.filter(sql => sql === 'ROLLBACK').length, 3);
  assert.ok(!statements.some(sql => sql.startsWith('UPDATE')));
});

test('duplicate warnings use only the signed-in requester and exclude archived and approved requests', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', email: 'test@example.org' };
  const matches = [{ id: 'a', code: 'BV-1', format: 'Cartaz', status: 'backlog' }];
  const queries: string[] = [];
  t.mock.method(getPool(), 'query', async (sql: string, params: unknown[]) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    queries.push(sql);
    assert.deepEqual(params, [user.id, 'Campanha de verão']);
    return { rows: matches };
  });
  const post = (title: unknown) => fetch(origin + '/requests/possible-duplicates', {
    method: 'POST', headers: { cookie: 'bv_hub_session=duplicate-test', 'content-type': 'application/json' },
    body: JSON.stringify({ title, requester_id: 'other' }),
  });
  for (const title of [null, '  ', 'a'.repeat(256)]) assert.equal((await post(title)).status, 400);
  const response = await post('Campanha de verão');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { matches });
  user.role = 'designer';
  assert.equal((await post('Campanha de verão')).status, 403);
  assert.equal(queries.length, 1);
  assert.ok(queries[0].includes('requester_id = $1::uuid'));
  assert.ok(queries[0].includes("data->>'archived_at' IS NULL"));
  assert.ok(queries[0].includes("data->>'status' <> 'approved'"));
  assert.ok(queries[0].includes("lower($2::text)"));
});

test('deadline reminder sync uses session scope, unique stages and only runs for the newest page', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', email: 'test@example.org' };
  const sync: string[] = [];
  t.mock.method(getPool(), 'query', async (sql: string, params: unknown[]) => {
    if (sql.includes('FROM app_sessions')) return { rows: [user] };
    if (sql.includes('INSERT INTO app_notifications')) {
      assert.deepEqual(params, [false, user.id, user.role]);
      sync.push(sql);
      return { rowCount: 0 };
    }
    assert.ok(sql.includes("n.type <> 'sla_risk'"));
    return { rows: sql.includes('count(*)') ? [{ count: 0 }] : [] };
  });
  for (const page of [0, 1]) {
    const res = await fetch(origin + '/requests/notifications?page=' + page, { headers: { cookie: 'bv_hub_session=deadline-test' } });
    assert.equal(res.status, 200);
  }
  assert.equal(sync.length, 1);
  for (const part of ['requester_id=$2', '12 hours', '36 hours', 'overdue', 'ON CONFLICT (user_id,source_key) DO NOTHING']) {
    assert.ok(sync[0].includes(part));
  }
});

test('comments persist the adjustment flag and accept older text-only clients', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'requester', name: 'Ana' };
  const requestId = '00000000-0000-4000-8000-000000000002';
  let stored = { requester_id: user.id, current_version: 2, comments: [] as { is_adjustment: boolean }[] };
  t.mock.method(getPool(), 'query', async () => ({ rows: [user] }));
  t.mock.method(getPool(), 'connect', async () => ({
    release() {},
    async query(sql: string, params: unknown[]) {
      if (sql.includes('FOR UPDATE')) return { rows: [{ data: structuredClone(stored) }] };
      if (sql.startsWith('UPDATE creative_requests')) stored = structuredClone(params[1]) as typeof stored;
      return { rows: [] };
    },
  }));
  for (const body of [{ content: 'Ajustar a cor', is_adjustment: true }, { content: 'Conferido' }]) {
    const response = await fetch(origin + '/requests/' + requestId + '/comments', {
      method: 'POST', headers: { cookie: 'bv_hub_session=test-session', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200);
  }
  assert.deepEqual(stored.comments.map(comment => comment.is_adjustment), [true, false]);
});
