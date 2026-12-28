import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendAuthMail, sendMail } from '../backend/mail.js';
import { passwordResetEmail } from '../backend/passwordResetEmail.js';

test('Resend receives registration links and both versions of the password reset code', async t => {
  const settings = { RESEND_API_KEY: 'test-only', RESEND_FROM_EMAIL: 'sender@example.invalid' };
  for (const [name, value] of Object.entries(settings)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }

  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, _options: RequestInit) =>
    Response.json({ id: 'test-id' }));
  const to = 'recipient@example.invalid';
  const link = 'https://example.invalid/#confirmar=registration-token';
  const reset = passwordResetEmail('123456');
  await sendAuthMail(to, 'Confirme seu e-mail', link);
  await sendAuthMail(to, reset.subject, reset.text, reset.html);

  assert.equal(fetch.mock.callCount(), 2);
  const bodies = fetch.mock.calls.map(({ arguments: [url, options] }) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.ok(options);
    assert.equal(new Headers(options.headers).get('Authorization'), 'Bearer test-only');
    const body = JSON.parse(String(options.body));
    assert.equal(body.from, 'BV Creative Hub <sender@example.invalid>');
    assert.deepEqual(body.to, [to]);
    return body;
  });
  assert.equal(bodies[0].text, link);
  assert.match(bodies[1].text, /123456/);
  assert.match(bodies[1].html, /123456/);
  fetch.mock.mockImplementation(async () => new Response(null, { status: 403 }));
  await assert.rejects(sendAuthMail(to, reset.subject, reset.text, reset.html), { code: 'MAIL_RESEND_HTTP_403' });
});

test('password reset sends the same code in a plain-text and HTML MIME message', async t => {
  for (const name of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL']) {
    const previous = process.env[name];
    process.env[name] = 'sender@example.invalid';
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const mockedFetch = t.mock.method(globalThis, 'fetch', async (_url: string, _options: RequestInit) =>
    Response.json({ access_token: 'test-only' }));
  const code = '123456';
  const email = passwordResetEmail(code);
  await sendMail('recipient@example.invalid', email.subject, email.text, email.html);
  assert.equal(mockedFetch.mock.callCount(), 2);
  const sentBody = mockedFetch.mock.calls[1].arguments[1]?.body;
  assert.equal(typeof sentBody, 'string');
  const sent = JSON.parse(String(sentBody));
  const message = Buffer.from(sent.raw, 'base64url').toString('utf8');
  const boundary = /Content-Type: multipart\/alternative; boundary="([^"]+)"/.exec(message)?.[1];
  assert.ok(boundary);
  const [, plain, html, end] = message.split(`--${boundary}`);
  assert.match(plain, /Content-Type: text\/plain; charset=UTF-8/);
  assert.match(html, /Content-Type: text\/html; charset=UTF-8/);
  assert.equal(end, '--\r\n');
  for (const part of [plain, html]) {
    const encoded = part.split('\r\n\r\n')[1];
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    assert.match(decoded, /123456/);
    assert.match(decoded, /expira em 15 minutos/);
  }
});
