import { NextResponse } from 'next/server';
import { verifySessionToken, getTokenFromRequest, isAdminUser } from '@/lib/db';
import { listReviews, addReview, deleteReview, SERIES_SLUGS } from '@/lib/comments';
import { rateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

function currentUser(request) {
  const token = getTokenFromRequest(request);
  return token ? verifySessionToken(token) : null;
}

function publicReview(r) {
  const { userId: _, ...rest } = r;
  return rest;
}

export async function GET(request) {
  const series = new URL(request.url).searchParams.get('series');
  if (!SERIES_SLUGS.includes(series)) {
    return NextResponse.json({ error: 'Неизвестный сериал' }, { status: 400 });
  }
  const { reviews, count, avg } = listReviews(series);
  const user = currentUser(request);
  return NextResponse.json({
    reviews: reviews.slice(0, 200).map((r) => ({ ...publicReview(r), own: !!user && r.userId === user.id })),
    count,
    avg,
    canModerate: !!user && isAdminUser(user)
  });
}

export async function POST(request) {
  const user = currentUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Войдите, чтобы оставить отзыв' }, { status: 401 });
  }
  if (!rateLimit(`review:${user.id}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Слишком много отзывов за час' }, { status: 429 });
  }

  let body = {};
  try { body = await request.json(); } catch {}
  const series = String(body.series || '');
  const text = String(body.text || '').replace(/\s+\n/g, '\n').trim();
  const rating = Number(body.rating);

  if (!SERIES_SLUGS.includes(series)) {
    return NextResponse.json({ error: 'Неизвестный сериал' }, { status: 400 });
  }
  if (text.length < 10 || text.length > 1500) {
    return NextResponse.json({ error: 'Отзыв должен быть от 10 до 1500 символов' }, { status: 400 });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    return NextResponse.json({ error: 'Оценка от 1 до 10' }, { status: 400 });
  }

  const review = addReview({ series, user, text, rating });
  return NextResponse.json({ success: true, review: { ...publicReview(review), own: true } });
}

export async function DELETE(request) {
  const user = currentUser(request);
  const { searchParams } = new URL(request.url);
  const series = searchParams.get('series');
  const id = searchParams.get('id');
  if (!user) return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
  if (!SERIES_SLUGS.includes(series) || !id) {
    return NextResponse.json({ error: 'Неверный запрос' }, { status: 400 });
  }

  const own = listReviews(series).reviews.find((r) => r.id === id);
  if (!own) return NextResponse.json({ error: 'Отзыв не найден' }, { status: 404 });
  if (own.userId !== user.id && !isAdminUser(user)) {
    return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
  }
  deleteReview(series, id);
  return NextResponse.json({ success: true });
}
