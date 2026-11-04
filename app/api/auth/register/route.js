import { NextResponse } from 'next/server';
import { createUser, ADMIN_EMAILS, createSessionToken } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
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

    const isPredefinedAdmin = ADMIN_EMAILS.some(e => e.toLowerCase() === email.toLowerCase());

    if (isPredefinedAdmin || user.isVerified) {
      const token = createSessionToken(user.id);
      const response = NextResponse.json({ 
        success: true, 
        user, 
        token, 
        message: 'Добро пожаловать в админ-панель Dexter Fan!' 
      });
      response.cookies.set('dexterverse_session', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365 * 10
      });
      return response;
    }

    // Send verification email for regular users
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
