import { NextResponse } from 'next/server';
import { verifyUser, createSessionToken, generateNewVerificationCode, SESSION_COOKIE } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';
import { rateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return NextResponse.json({ error: 'Введите email и пароль' }, { status: 400 });
    }
    if (email.length > 254 || password.length > 200) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    const ip = getClientIp(request);
    const emailKey = String(email).trim().toLowerCase();
    if (!rateLimit(`login-ip:${ip}`, 20, 15 * 60 * 1000) || !rateLimit(`login-email:${emailKey}`, 10, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком много попыток входа. Подождите 15 минут.' }, { status: 429 });
    }

    const user = verifyUser(email, password);
    if (!user) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    if (user.isVerified === false) {
      try {
        const { code, token, name } = generateNewVerificationCode(user.email);
        await sendVerificationEmail({ email: user.email, code, token, name });
      } catch (e) {
        console.error('Error resending verification code on login:', e);
      }

      return NextResponse.json({ 
        error: 'Пожалуйста, подтвердите вашу почту', 
        requiresVerification: true, 
        email: user.email 
      }, { status: 403 });
    }

    const token = createSessionToken(user.id);

    const response = NextResponse.json({ user, success: true });
    response.cookies.set('dexterverse_session', token, SESSION_COOKIE);

    return response;
  } catch (error) {
    return NextResponse.json({ error: 'Ошибка входа' }, { status: 500 });
  }
}
