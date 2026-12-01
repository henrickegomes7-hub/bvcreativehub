import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { apiRouter } from '../backend/routes.js';
import { getPool } from '../backend/database.js';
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

test('request codes keep the entire database sequence and at least three digits', () => {
  for (const [sequence, suffix] of [['1', '001'], ['999', '999'], ['1000', '1000'], ['9007199254740993', '9007199254740993']]) {
    assert.equal(formatRequestCode('2026', sequence), `BV-2026-${suffix}`);
  }
});

test('personal pending requests require a session and return a bounded page for the signed-in role', async t => {
  const user = { id: '00000000-0000-4000-8000-000000000001', role: 'designer', name: 'Ana', email: 'ana@gmail.com' };
  const rows = Array.from({ length: 7 }, (_, index) => ({ data: { id: String(index) } }));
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
  assert.deepEqual(await response.json(), { requests: rows.slice(0, 6).map(row => row.data), hasMore: true });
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
