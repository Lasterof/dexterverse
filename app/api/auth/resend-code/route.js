import { NextResponse } from 'next/server';
import { generateNewVerificationCode } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';
import { rateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (typeof email !== 'string' || !email || email.length > 254) {
      return NextResponse.json({ error: 'Укажите email' }, { status: 400 });
    }

    const emailKey = String(email).trim().toLowerCase();
    if (!rateLimit(`resend-ip:${getClientIp(request)}`, 5, 15 * 60 * 1000) || !rateLimit(`resend-email:${emailKey}`, 3, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком часто. Попробуйте через 15 минут.' }, { status: 429 });
    }

    // Same answer whether or not the address has a pending account: this form must not
    // tell a stranger which emails are registered.
    try {
      const { code, token, name } = generateNewVerificationCode(emailKey);
      await sendVerificationEmail({ email: emailKey, code, token, name });
    } catch (e) {
      console.warn('resend-code skipped:', e.message);
    }

    return NextResponse.json({ success: true, message: 'Если почта ждёт подтверждения, мы отправили новый код' });
  } catch (error) {
    return NextResponse.json({ error: 'Не удалось отправить код' }, { status: 400 });
  }
}
