// Email sending service via Resend API
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dexterverse.online';
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'Dexter Fan <auth@kinonova.site>';

export async function sendVerificationEmail({ email, code, token, name }) {
  if (!email || !code) {
    throw new Error('Email and verification code are required');
  }

  const verifyUrl = `${SITE_URL}/api/auth/verify-email?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token || '')}`;
  // The name is typed by the user and goes into HTML: escape it.
  const userName = String(name || email.split('@')[0]).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Код подтверждения Dexter Fan</title>
</head>
<body style="margin: 0; padding: 0; background-color: #07070a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #ffffff;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #07070a; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background: #121014; border-radius: 24px; border: 1px solid rgba(229, 9, 56, 0.2); overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.8);">
          <tr>
            <td style="padding: 35px 35px 20px; text-align: center; border-bottom: 1px solid rgba(255,255,255,0.06);">
              <div style="font-size: 26px; font-weight: 900; letter-spacing: 2px; color: #ffffff;">
                DEXTER <span style="color: #e50938; background: rgba(229,9,56,0.15); padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(229,9,56,0.4); font-size: 14px;">FAN</span>
              </div>
              <p style="margin: 8px 0 0; color: #8a8d98; font-size: 13px;">Неофициальный фан-портал вселенной Декстера Моргана</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 35px 35px 25px; text-align: center;">
              <h1 style="margin: 0 0 12px; font-size: 22px; font-weight: 700; color: #ffffff;">Подтверждение регистрации</h1>
              <p style="margin: 0 0 25px; font-size: 14px; line-height: 1.6; color: #b5b8c2;">
                Здравствуйте, <strong style="color: #ffffff;">${userName}</strong>!<br>
                Для завершения регистрации и входа в аккаунт введите 6-значный код:
              </p>
              <div style="background: #181418; border: 2px dashed #e50938; border-radius: 16px; padding: 18px 24px; display: inline-block; margin: 0 auto 25px;">
                <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #ffffff; font-family: monospace;">${code}</span>
              </div>
              <p style="margin: 0 0 25px; font-size: 12px; color: #8a8d98;">
                Код действителен в течение <strong>15 минут</strong>.
              </p>
              <div>
                <a href="${verifyUrl}" target="_blank" style="display: inline-block; background-color: #e50938; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 32px; border-radius: 12px; box-shadow: 0 8px 20px rgba(229, 9, 56, 0.35);">
                  Подтвердить в 1 клик
                </a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set: verification email not sent');
    return null;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [email],
        subject: `Код подтверждения для Dexter Fan: ${code}`,
        html: htmlContent,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error('Resend API error:', data);
    }
    return data;
  } catch (err) {
    console.error('sendVerificationEmail exception:', err);
    return null;
  }
}
