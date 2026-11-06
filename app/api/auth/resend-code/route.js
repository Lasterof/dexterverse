import { NextResponse } from 'next/server';
import { generateNewVerificationCode } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';
import { rateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return NextResponse.json({ error: 'Укажите email' }, { status: 400 });
    }

    const emailKey = String(email).trim().toLowerCase();
    if (!rateLimit(`resend-ip:${getClientIp(request)}`, 5, 15 * 60 * 1000) || !rateLimit(`resend-email:${emailKey}`, 3, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком часто. Попробуйте через 15 минут.' }, { status: 429 });
    }

    const { code, token, name } = generateNewVerificationCode(email);
    await sendVerificationEmail({ email, code, token, name });

    return NextResponse.json({ success: true, message: 'Новый код отправлен на почту' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Не удалось отправить код' }, { status: 400 });
  }
}
