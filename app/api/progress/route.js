import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, getUserProgress, saveUserProgress } from '@/lib/db';
import { rateLimit } from '@/lib/rateLimit';
import { sanitizeProgress, mergeProgress } from '@/lib/progress';
import { findEpisode } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const MAX_BODY = 100_000; // far above the ~20 KB of a fully watched franchise

// One call both ways: the client sends what changed and gets the merged history back.
export async function POST(request) {
  const user = verifySessionToken(getTokenFromRequest(request));
  if (!user) return NextResponse.json({ error: 'Требуется вход' }, { status: 401 });
  if (!rateLimit(`progress:${user.id}`, 30, 60_000)) {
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

  const incoming = sanitizeProgress(body?.items, Date.now(), (slug, s, e) => Boolean(findEpisode(slug, s, e)));
  const merged = mergeProgress(getUserProgress(user.id), incoming);
  if (Object.keys(incoming).length > 0) saveUserProgress(user.id, merged);
  return NextResponse.json({ progress: merged });
}
