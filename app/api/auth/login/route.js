import { NextResponse } from 'next/server';
import { verifyUser, createSessionToken, generateNewVerificationCode } from '@/lib/db';
import { sendVerificationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Введите email и пароль' }, { status: 400 });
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

    const response = NextResponse.json({ user, token, success: true });
    response.cookies.set('dexterverse_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 10
    });

    return response;
  } catch (error) {
    return NextResponse.json({ error: 'Ошибка входа' }, { status: 500 });
  }
}
