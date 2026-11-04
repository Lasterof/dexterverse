import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, createSessionToken } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const token = getTokenFromRequest(request);
    if (!token) {
      return NextResponse.json({ user: null });
    }

    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ user: null });
    }

    let activeToken = token;
    if (!token.startsWith('dx_')) {
      try {
        activeToken = createSessionToken(user.id);
      } catch {}
    }

    const { salt: _, passwordHash: __, ...safeUser } = user;
    const response = NextResponse.json({ user: safeUser, token: activeToken });

    response.cookies.set('dexterverse_session', activeToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 10
    });

    return response;
  } catch (err) {
    console.error('API /api/auth/me error:', err);
    return NextResponse.json({ user: null });
  }
}
