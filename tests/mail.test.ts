import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendMail } from '../backend/mail.js';
import { passwordResetEmail } from '../backend/passwordResetEmail.js';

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
