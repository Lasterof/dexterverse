import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, isAdminUser } from '@/lib/db';
import { getDashboard, RANGES } from '@/lib/dashboard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const token = getTokenFromRequest(request);
    const user = token ? verifySessionToken(token) : null;
    if (!user || !isAdminUser(user)) {
      return NextResponse.json({ error: 'Доступ запрещён: требуются права администратора' }, { status: 403 });
    }

    const range = new URL(request.url).searchParams.get('range') || 'today';
    const dashboard = getDashboard(RANGES.includes(range) ? range : 'today');

    return NextResponse.json(
      { success: true, dashboard, admin: { email: user.email, name: user.name } },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Admin analytics stats error:', error);
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
  }
}
