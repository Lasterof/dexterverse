import { NextResponse } from 'next/server';
import { 
  verifySessionToken, 
  getTokenFromRequest, 
  isAdminUser 
} from '@/lib/db';
import { getAnalyticsStats } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const token = getTokenFromRequest(request);
    let isAdmin = false;
    if (token) {
      const user = verifySessionToken(token);
      if (user && isAdminUser(user)) {
        isAdmin = true;
      }
    }

    const stats = getAnalyticsStats();

    return NextResponse.json({
      success: true,
      stats,
      isAdmin
    });
  } catch (error) {
    console.error('Stats API error:', error);
    return NextResponse.json({ error: error.message || 'Ошибка сервера' }, { status: 500 });
  }
}
