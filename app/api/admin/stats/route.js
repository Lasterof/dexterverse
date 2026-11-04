import { NextResponse } from 'next/server';
import { 
  verifySessionToken, 
  getTokenFromRequest, 
  isAdminUser 
} from '@/lib/db';
import { getAnalyticsStats } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

function getAuthenticatedAdmin(request) {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  const user = verifySessionToken(token);
  if (!user || !isAdminUser(user)) return null;
  return user;
}

export async function GET(request) {
  try {
    const admin = getAuthenticatedAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: 'Доступ запрещён: требуются права администратора' },
        { status: 403 }
      );
    }

    const stats = getAnalyticsStats();

    return NextResponse.json({
      success: true,
      stats,
      admin: {
        email: admin.email,
        name: admin.name
      }
    });
  } catch (error) {
    console.error('Admin analytics stats error:', error);
    return NextResponse.json({ error: error.message || 'Ошибка сервера' }, { status: 500 });
  }
}
