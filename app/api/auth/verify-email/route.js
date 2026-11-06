import { NextResponse } from 'next/server';
import { verifyEmailCode, verifyEmailToken, createSessionToken } from '@/lib/db';
import { rateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, code } = body;

    if (!email || !code) {
      return NextResponse.json({ error: 'Введите email и код подтверждения' }, { status: 400 });
    }

    if (!rateLimit(`verify-ip:${getClientIp(request)}`, 15, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Слишком много попыток. Подождите 15 минут.' }, { status: 429 });
    }

    const user = verifyEmailCode(email, code);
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
    return NextResponse.json({ error: error.message || 'Ошибка подтверждения' }, { status: 400 });
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const token = searchParams.get('token');

    if (!email || !token) {
      return NextResponse.redirect(new URL('/?error=invalid_verification', request.url));
    }

    const user = verifyEmailToken(email, token);
    const sessionToken = createSessionToken(user.id);

    const redirectResponse = NextResponse.redirect(new URL('/?verified=1', request.url));
    redirectResponse.cookies.set('dexterverse_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 10
    });

    return redirectResponse;
  } catch (error) {
    return NextResponse.redirect(new URL('/?error=verification_failed', request.url));
  }
}
