import { NextResponse } from 'next/server';
import {
  verifySessionToken,
  getTokenFromRequest,
  isAdminUser
} from '@/lib/db';
import { getAnalyticsStats } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

// Analytics contain visitor IPs and viewing history: admins only.
export async function GET(request) {
  try {
    const token = getTokenFromRequest(request);
    const user = token ? verifySessionToken(token) : null;
    if (!user || !isAdminUser(user)) {
      return NextResponse.json(
        { error: 'Доступ запрещён: требуются права администратора' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      stats: getAnalyticsStats(),
      isAdmin: true
    });
  } catch (error) {
    console.error('Stats API error:', error);
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
  }
}
