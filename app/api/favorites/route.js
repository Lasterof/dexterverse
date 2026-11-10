import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, getUserFavorites, saveUserFavorites } from '@/lib/db';
import { rateLimit } from '@/lib/rateLimit';
import { sanitizeFavorites, mergeFavorites } from '@/lib/favoritesRules';
import { findEpisode } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const MAX_BODY = 60_000; // 500 records at ~60 bytes each, with room to spare

// One call both ways, like /api/progress: the client sends what changed and gets the merged list back.
export async function POST(request) {
  const user = verifySessionToken(getTokenFromRequest(request));
  if (!user) return NextResponse.json({ error: 'Требуется вход' }, { status: 401 });
  if (!rateLimit(`favorites:${user.id}`, 60, 60_000)) {
    return NextResponse.json({ error: 'Слишком много запросов' }, { status: 429 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'Слишком большой запрос' }, { status: 413 });

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Неверный формат' }, { status: 400 });
  }

  const incoming = sanitizeFavorites(body?.items, Date.now(), (slug, s, e) => Boolean(findEpisode(slug, s, e)));
  const merged = mergeFavorites(getUserFavorites(user.id), incoming);
  if (Object.keys(incoming).length > 0) saveUserFavorites(user.id, merged);
  return NextResponse.json({ favorites: merged });
}
