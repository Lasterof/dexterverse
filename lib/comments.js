import crypto from 'crypto';
import { getDb } from './db.js';

export const SERIES_SLUGS = ['dexter', 'new-blood', 'original-sin', 'resurrection'];
const MAX_PER_SERIES = 2000;

export function listReviews(series) {
  const list = getDb().prepare('SELECT data FROM reviews WHERE series = ? ORDER BY rowid DESC').all(series).map((r) => JSON.parse(r.data));
  const count = list.length;
  const avg = count ? list.reduce((a, r) => a + r.rating, 0) / count : null;
  return { reviews: list, count, avg: avg ? Math.round(avg * 10) / 10 : null };
}

export function addReview({ series, user, text, rating }) {
  const review = {
    id: 'rv_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    userId: user.id,
    author: (user.name || user.email.split('@')[0]).slice(0, 40),
    rating,
    text,
    createdAt: new Date().toISOString()
  };
  const db = getDb();
  db.transaction(() => {
    db.prepare('INSERT INTO reviews (id, series, data) VALUES (?, ?, ?)').run(review.id, series, JSON.stringify(review));
    db.prepare('DELETE FROM reviews WHERE series = ? AND rowid NOT IN (SELECT rowid FROM reviews WHERE series = ? ORDER BY rowid DESC LIMIT ?)').run(series, series, MAX_PER_SERIES);
  })();
  return review;
}

export function deleteReview(series, id) {
  return getDb().prepare('DELETE FROM reviews WHERE series = ? AND id = ?').run(series, id).changes > 0;
}
