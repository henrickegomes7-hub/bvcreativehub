import assert from 'node:assert/strict';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { resolve, join, basename, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import pg from 'pg';
import express from 'express';
import { getPool, ensureDatabaseSchema } from '../backend/database.ts';
import { sessionHash } from '../backend/auth.ts';

const repo = process.cwd();
const lab = await realpath(process.env.BV_AUDIT_LAB);
assert.equal(dirname(lab), await realpath(tmpdir()));
assert.match(basename(lab), /^bvh-lab-[a-f0-9]+$/);
const password = (await readFile(join(lab, 'pgpass'), 'utf8')).trim();
const conn = new URL('postgresql://bv_lab@127.0.0.1:55371/postgres');
conn.password = password;
const control = new pg.Client({ connectionString: conn.href });
await control.connect();
const info = (await control.query("SELECT current_user AS owner, current_setting('data_directory') AS dir")).rows[0];
assert.equal(info.owner, 'bv_lab');
assert.equal(await realpath(info.dir), await realpath(join(lab, 'pgdata')));
const database = 'audit_' + randomBytes(10).toString('hex');
await control.query('CREATE DATABASE ' + database);
conn.pathname = '/' + database;
Object.assign(process.env, { DATABASE_URL: conn.href, DATABASE_TRANSPORT: 'tcp', NODE_ENV: 'test',
  VERCEL: '1', ADMIN_EMAIL: 'admin@example.invalid', ADMIN_BOOTSTRAP_TOKEN: randomBytes(32).toString('hex'),
  GMAIL_CLIENT_ID: 'local', GMAIL_CLIENT_SECRET: 'local', GMAIL_REFRESH_TOKEN: 'local', GMAIL_SENDER_EMAIL: 'lab@example.invalid' });
const transport = globalThis.fetch;
let lastMail = '';
globalThis.fetch = async (url, options) => {
  if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'synthetic' });
  if (url === 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send') {
    const mime = Buffer.from(JSON.parse(options.body).raw, 'base64url').toString();
    lastMail = Buffer.from(mime.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0], 'base64').toString();
    return Response.json({});
  }
  throw Error('Unconfigured external transport');
};
let server, browser;
try {
  const migrations = join(repo, 'database/migrations');
  for (const file of (await readdir(migrations)).filter(f => f.endsWith('.sql')).sort()) {
    await getPool().query(await readFile(join(migrations, file), 'utf8'));
  }
  await ensureDatabaseSchema();
  // The entry point loads dotenv from cwd. Import it from the empty lab context.
  process.chdir(lab);
  const { default: api } = await import('../server.ts');
  process.chdir(repo);
  const app = express().use(api).use(express.static(join(repo, 'dist'), { extensions: ['html'] }));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  process.env.APP_URL = origin;
  async function call(method, path, cookie, body, expected = 200, extra = {}) {
    const binary = Buffer.isBuffer(body);
    const res = await transport(origin + '/api' + path, {method, headers: {
      'content-type': binary ? 'application/octet-stream' : 'application/json', ...(cookie ? {cookie} : {}), ...extra
    }, body: binary ? body : JSON.stringify(body)});
    assert.equal(res.status, expected, method + ' ' + path + ' returned ' + res.status);
    return res;
  }
  const pass = randomBytes(24).toString('hex');
  const adminResp = await call('POST','/auth/bootstrap-admin',null,{name:'Lab Admin',email:process.env.ADMIN_EMAIL,password:pass,bootstrapToken:process.env.ADMIN_BOOTSTRAP_TOKEN},201);
  const admin = adminResp.headers.get('set-cookie').split(';')[0];
  const address = 'owner@example.invalid';
  await call('POST','/auth/registration/request',null,{email:address});
  const token = new URLSearchParams(new URL(lastMail.match(/http:\/\/\S+/)[0]).hash.slice(1)).get('confirmar');
  await call('POST','/auth/register',null,{name:'Lab Owner', email:address,password:pass,registrationToken:token},201);
  const login = await call('POST','/auth/login',null,{email:address,password:pass});
  const owner = login.headers.get('set-cookie').split(';')[0];
  const accounts = {};
  for (const role of ['requester','designer','art_director']) {
    const result = await getPool().query("INSERT INTO app_users(name,email,role,password_hash) VALUES($1,$2,$3,'unused') RETURNING id",[role,role+'@example.invalid',role]);
    const id = result.rows[0].id;
    const token = randomBytes(32).toString('base64url');
    await getPool().query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[sessionHash(token),id]);
    accounts[role] = {id,cookie:'bv_hub_session='+token};
  }
  const b = accounts.requester.cookie, designer = accounts.designer.cookie, art = accounts.art_director.cookie;
  await call('GET','/users',null,undefined,401);
  await call('GET','/users',b,undefined,403);
  await call('GET','/users',admin);
  await call('POST','/invitations',admin,{email:'invite@example.invalid',role:'designer'},201);
  assert.ok(lastMail.includes('#invitation='));
  const payload = {title:'Lab private demand',description:'Briefing',department_id:'dept-cartoes',priority:'low',format:'social_feed',
    deadline:'2029-01-01T12:00:00Z',estimated_hours:12,tags:[],briefing:{delivery_email:address,delivery_whatsapp:'11999999999'}};
  const key = randomUUID(), headers = {'idempotency-key':key};
  await call('POST','/requests',owner,payload,201,headers);
  await call('POST','/requests',owner,payload,200,headers);
  const path = '/requests/'+key;
  assert.equal((await (await call('GET','/requests',b)).json()).requests.length,0);
  await call('PATCH',path,owner,{...payload,title:'Lab edit'});
  for (const role of ['assignee','approver']) {
    const person = accounts[role === 'assignee' ? 'designer' : 'art_director'];
    await call('PATCH',path+'/'+role,admin,{expected:null,[role+'Id']:person.id});
  }
  for (const cookie of [owner,designer,art,admin]) await call('GET',path,cookie);
  await call('POST',path+'/comments',owner,{content:'Ajuste',is_adjustment:true});
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WHK2T8AAAAASUVORK5CYII=', 'base64');
  const uploaded = await (await call('POST',path+'/files',designer,image,201,{'x-file-name':'sample.png','x-file-type':'image/png'})).json();
  const filePath = path+'/files/'+uploaded.file.id;
  const file = await call('GET',filePath,owner);
  assert.match(file.headers.get('cache-control'),/no-store/);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),image);
  await call('GET',filePath,b,undefined,404);
  for (const status of ['in_progress','review','client_approval']) {
    await call('PATCH',path+'/status',designer,{status,fileId:uploaded.file.id,guidance:'Revisar'});
  }
  const review = {decision:'changes_requested',feedback:'Rever cor',expected_version:1,checklist:[]};
  await call('POST',path+'/approvals',owner,review);
  for (const status of ['review','client_approval']) await call('PATCH',path+'/status',designer,{status,fileId:uploaded.file.id,guidance:'Revisar'});
  const approvals = await Promise.all([1,2].map(()=>transport(origin+'/api'+path+'/approvals',{method:'POST',headers:{cookie:owner,'content-type':'application/json'},body:JSON.stringify({...review,decision:'approved',expected_version:2})})));
  assert.deepEqual(approvals.map(r=>r.status).sort(),[200,409]);
  const detail = (await (await call('GET',path,owner)).json()).request;
  assert.equal(detail.comments[0].is_adjustment,true);
  assert.ok(detail.history.length && detail.status === 'approved');
  await call('GET','/requests/export',admin);
  console.log('PASS workflow, role scopes, download, concurrent approvals, persistence');
  const {chromium} = createRequire(join(lab,'package.json'))('playwright-core');
  browser = await chromium.launch({executablePath:process.env.BV_AUDIT_BROWSER,headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const page = await context.newPage();
  await page.goto(origin);
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await page.reload();
  for (const [cookie,expected] of [[owner,1],[b,0],[null,401]]) {
    await context.clearCookies();
    if(cookie) await context.addCookies([{name:'bv_hub_session',value:cookie.split('=')[1],url:origin}]);
    const value = await page.evaluate(async()=>{const r=await fetch('/api/requests');return r.ok?(await r.json()).requests.length:r.status;});
    assert.equal(value,expected);
  }
  assert.equal(await page.evaluate(async()=>{for(const key of await caches.keys()){for(const r of await (await caches.open(key)).keys())if(new URL(r.url).pathname.startsWith('/api/'))return true;}return false;}),false);
  await context.setOffline(true);
  await page.goto(origin+'/politica-de-privacidade');
  assert.match(await page.title(),/Privacidade/i);
  console.log('PASS shared browser, A/B/anonymous, offline privacy page');
  await call('POST','/auth/password-reset/request',null,{email:address});
  const code=lastMail.match(/\b\d{6}\b/)[0];
  const verified=await (await call('POST','/auth/password-reset/verify',null,{email:address,code})).json();
  await call('POST','/auth/password-reset/complete',null,{resetToken:verified.resetToken,password:pass+'2'});
  await call('GET','/auth/me',owner,undefined,401);
  await call('POST','/auth/logout',admin,undefined,204);
  await call('GET','/auth/me',admin,undefined,401);
  await getPool().query("UPDATE app_users SET active=false WHERE id=$1",[accounts.designer.id]);
  await call('GET','/auth/me',designer,undefined,401);
  await getPool().query("UPDATE app_sessions SET expires_at=now() WHERE user_id=$1",[accounts.requester.id]);
  await call('GET','/auth/me',b,undefined,401);
  console.log('PASS registration, login, invitation transport, reset, revocation, expiry and deactivation');
} finally {
  process.chdir(repo);
  await browser?.close();
  if(server) await new Promise(resolve=>server.close(resolve));
  await getPool().end();
  await control.query('DROP DATABASE '+database);
  await control.end();
}
