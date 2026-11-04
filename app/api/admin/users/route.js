import { NextResponse } from 'next/server';
import { 
  verifySessionToken, 
  getTokenFromRequest, 
  isAdminUser, 
  isMainAdmin,
  getAllUsersForAdmin, 
  deleteUserByAdmin, 
  toggleUserVerifiedByAdmin,
  toggleUserAdminByAdmin
} from '@/lib/db';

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

    const users = getAllUsersForAdmin();
    const stats = {
      totalUsers: users.length,
      verifiedUsers: users.filter(u => u.isVerified).length,
      unverifiedUsers: users.filter(u => !u.isVerified).length,
      adminCount: users.filter(u => u.isAdmin || u.role === 'admin').length,
      totalFavorites: users.reduce((sum, u) => sum + (u.favoritesCount || 0), 0),
      totalProgress: users.reduce((sum, u) => sum + (u.progressCount || 0), 0),
    };

    return NextResponse.json({
      success: true,
      stats,
      users,
      admin: {
        email: admin.email,
        name: admin.name,
        isMainAdmin: isMainAdmin(admin)
      }
    });
  } catch (error) {
    console.error('Admin users API error:', error);
    return NextResponse.json({ error: error.message || 'Ошибка сервера' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const admin = getAuthenticatedAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: 'Доступ запрещён: требуются права администратора' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    if (!userId) {
      return NextResponse.json({ error: 'Не указан ID пользователя' }, { status: 400 });
    }

    deleteUserByAdmin(userId);
    const users = getAllUsersForAdmin();
    return NextResponse.json({ success: true, users });
  } catch (error) {
    console.error('Admin delete user error:', error);
    return NextResponse.json({ error: error.message || 'Не удалось удалить пользователя' }, { status: 400 });
  }
}

export async function PATCH(request) {
  try {
    const admin = getAuthenticatedAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: 'Доступ запрещён: требуются права администратора' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { userId, action } = body;
    if (!userId) {
      return NextResponse.json({ error: 'Не указан ID пользователя' }, { status: 400 });
    }

    if (action === 'toggle-verified') {
      const isVerified = toggleUserVerifiedByAdmin(userId);
      return NextResponse.json({ success: true, isVerified });
    }

    if (action === 'toggle-admin') {
      const result = toggleUserAdminByAdmin(userId, admin);
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json({ error: 'Неизвестное действие' }, { status: 400 });
  } catch (error) {
    console.error('Admin patch user error:', error);
    return NextResponse.json({ error: error.message || 'Ошибка изменения пользователя' }, { status: 400 });
  }
}
