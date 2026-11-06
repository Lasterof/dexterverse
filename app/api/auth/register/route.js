import { NextResponse } from 'next/server';
import { createUser } from '@/lib/db';
import { rateLimit, getClientIp } from '@/lib/rateLimit';
import { sendVerificationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    if (!rateLimit(`register:${getClientIp(request)}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком много регистраций. Попробуйте позже.' }, { status: 429 });
    }

    const body = await request.json();
    const { email, password, name } = body;

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Пожалуйста, введите корректный email адрес' }, { status: 400 });
    }

    if (!password || password.length < 6) {
      return NextResponse.json({ error: 'Пароль должен содержать не менее 6 символов' }, { status: 400 });
    }

    const user = createUser({
      email,
      password,
      name: name?.trim() || ''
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
