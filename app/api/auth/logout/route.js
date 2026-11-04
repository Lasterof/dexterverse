import { NextResponse } from 'next/server';
import { deleteSessionToken } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let token = request.cookies.get('dexterverse_session')?.value || request.cookies.get('kinonova_session')?.value;
  if (!token) {
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }
  if (!token) {
    try {
      const body = await request.json();
      token = body?.token;
    } catch {}
  }

  if (token) {
    deleteSessionToken(token);
  }

  const response = NextResponse.json({ success: true, revoked: true });
  response.cookies.delete('dexterverse_session');
  response.cookies.delete('kinonova_session');
  return response;
}
