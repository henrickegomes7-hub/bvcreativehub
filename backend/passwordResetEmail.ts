export const PASSWORD_RESET_EXPIRY_MINUTES = 15;

export function passwordResetEmail(code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error('INVALID_RESET_CODE');

  const expiry = `O código expira em ${PASSWORD_RESET_EXPIRY_MINUTES} minutos.`;
  const safety = 'Se você não solicitou a redefinição, ignore este e-mail.';
  return {
    subject: 'Seu código de recuperação | BV Creative Hub',
    text: [
      'Redefina sua senha no BV Creative Hub',
      `Digite este código na tela de recuperação: ${code}`,
      expiry,
      safety,
    ].join('\n\n'),
    html: `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Código de recuperação | BV Creative Hub</title>
</head>
<body style="margin:0;padding:0;background-color:#f0f2ee;color:#132743;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f0f2ee">
    <tr><td align="center" style="padding:28px 12px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;border:1px solid #dce1d7;border-radius:16px;background-color:#ffffff">
        <tr><td bgcolor="#132743" style="padding:24px 26px;border-top:5px solid #B4C70E;border-radius:15px 15px 0 0;color:#ffffff">
          <p style="margin:0;font-size:20px;line-height:26px;font-weight:bold"><span style="color:#B4C70E">BV</span> Creative Hub</p>
        </td></tr>
        <tr><td style="padding:30px 26px 26px;color:#132743">
          <h1 style="margin:0 0 12px;font-size:27px;line-height:34px">Redefina sua senha</h1>
          <p style="margin:0 0 22px;font-size:16px;line-height:24px;color:#435267">Digite o código abaixo na tela de recuperação do Hub.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f2f6d8" style="border:1px solid #c9d55d;border-radius:12px">
            <tr><td align="center" style="padding:18px 10px 20px;color:#132743">
              <p style="margin:0 0 7px;font-size:13px;line-height:19px;font-weight:bold">Código de recuperação</p>
              <p style="margin:0;font:bold 34px/42px 'Courier New',monospace;letter-spacing:4px">${code}</p>
            </td></tr>
          </table>
          <p style="margin:18px 0 0;padding-left:12px;border-left:3px solid #D26C00;font-size:14px;line-height:21px;font-weight:bold">${expiry}</p>
        </td></tr>
        <tr><td bgcolor="#f7f8f5" style="padding:18px 26px;border-top:1px solid #e4e7e0;border-radius:0 0 15px 15px;color:#435267">
          <p style="margin:0;font-size:14px;line-height:21px">${safety}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}
