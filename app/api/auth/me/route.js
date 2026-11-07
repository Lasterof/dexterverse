import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, createSessionToken, deleteSessionToken, shouldRenewToken, SESSION_COOKIE } from '@/lib/db';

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

    // Sliding session: swap old/legacy tokens for a fresh 90-day one and revoke the old.
    let activeToken = token;
    if (shouldRenewToken(token)) {
      try {
        activeToken = createSessionToken(user.id);
        deleteSessionToken(token);
      } catch {
        activeToken = token;
      }
    }

    const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safeUser } = user;
    // The token lives only in the httpOnly cookie; never hand it to page scripts.
    const response = NextResponse.json({ user: safeUser });
    response.cookies.set('dexterverse_session', activeToken, SESSION_COOKIE);
    return response;
  } catch (err) {
    console.error('API /api/auth/me error:', err);
    return NextResponse.json({ user: null });
  }
}
