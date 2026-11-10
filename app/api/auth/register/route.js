import { NextResponse } from 'next/server';
import { createUser } from '@/lib/db';
import { rateLimit, getClientIp } from '@/lib/rateLimit';
import { sendVerificationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request) {
  try {
    if (!rateLimit(`register:${getClientIp(request)}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком много регистраций. Попробуйте позже.' }, { status: 429 });
    }

    const body = await request.json();
    const { email, password, name } = body;

    if (typeof email !== 'string' || email.length > 254 || !EMAIL_RE.test(email.trim())) {
      return NextResponse.json({ error: 'Пожалуйста, введите корректный email адрес' }, { status: 400 });
    }

    // The upper bound keeps one request from making the server hash megabytes.
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) {
      return NextResponse.json({ error: 'Пароль должен быть от 6 до 200 символов' }, { status: 400 });
    }

    const user = createUser({
      email,
      password,
      name: typeof name === 'string' ? name.trim() : ''
    });

    // Everyone (admins included) confirms their email before the first session
    try {
      if (user.verificationCode) {
        await sendVerificationEmail({
          email: user.email,
          code: user.verificationCode,
          token: user.verificationToken,
          name: user.name
        });
      }
    } catch (emailErr) {
      console.error('Failed to send verification email:', emailErr);
    }

    return NextResponse.json({ 
      success: true, 
      requiresVerification: true, 
      email: user.email,
      message: 'Код подтверждения отправлен на вашу почту' 
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Ошибка регистрации' }, { status: 400 });
  }
}
