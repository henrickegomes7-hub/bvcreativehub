import { randomBytes } from 'node:crypto';

export async function sendAuthMail(to: string, subject: string, body: string, html?: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey && !sender) return sendMail(to, subject, body, html);
  if (!apiKey || !sender) throw new Error('MAIL_NOT_CONFIGURED');
  if ([to, sender].some(value => /[\r\n]/.test(value))) throw new Error('INVALID_RECIPIENT');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `BV Creative Hub <${sender}>`,
      to: [to],
      subject,
      text: body,
      html,
    }),
  });
  if (!response.ok) {
    throw Object.assign(new Error('Resend rejected the email'), { code: `MAIL_RESEND_HTTP_${response.status}` });
  }
}

function encodeMailPart(type: 'plain' | 'html', content: string): string {
  const lines = Buffer.from(content, 'utf8').toString('base64').match(/.{1,76}/g) ?? [];
  return [
    `Content-Type: text/${type}; charset=UTF-8`,
    'Content-Transfer-Encoding: base64',
    '',
    ...lines,
  ].join('\r\n');
}

export async function sendMail(to: string, subject: string, body: string, html?: string): Promise<void> {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL } = process.env;
  if (![GMAIL_CLIENT_ID,GMAIL_CLIENT_SECRET,GMAIL_REFRESH_TOKEN,GMAIL_SENDER_EMAIL].every(Boolean)) throw new Error('MAIL_NOT_CONFIGURED');
  if ([to,GMAIL_SENDER_EMAIL].some(value => /[\r\n]/.test(value!))) throw new Error('INVALID_RECIPIENT');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method:'POST', signal:AbortSignal.timeout(10000),
    body:new URLSearchParams({client_id:GMAIL_CLIENT_ID!,client_secret:GMAIL_CLIENT_SECRET!,refresh_token:GMAIL_REFRESH_TOKEN!,grant_type:'refresh_token'}),
  });
  const token = await response.json();
  if (!response.ok && token.error === 'invalid_grant') throw new Error('MAIL_REFRESH_TOKEN_INVALID');
  if (!response.ok && token.error === 'invalid_client') throw new Error('MAIL_OAUTH_CLIENT_INVALID');
  if (!response.ok || typeof token.access_token !== 'string') throw new Error('MAIL_AUTH_FAILED');
  const boundary = `bv_${randomBytes(16).toString('hex')}`;
  const content = html === undefined
    ? [encodeMailPart('plain', body)]
    : [
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      encodeMailPart('plain', body),
      `--${boundary}`,
      encodeMailPart('html', html),
      `--${boundary}--`,
    ];
  const message = [
    `From: BV Creative Hub <${GMAIL_SENDER_EMAIL}>`, `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    ...content,
    '',
  ].join('\r\n');
  const sent = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method:'POST', signal:AbortSignal.timeout(10000),
    headers:{Authorization:`Bearer ${token.access_token}`,'Content-Type':'application/json'},
    body:JSON.stringify({raw:Buffer.from(message).toString('base64url')}),
  });
  if (!sent.ok) throw new Error('MAIL_SEND_FAILED');
}
