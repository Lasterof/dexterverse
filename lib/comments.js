import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR } from './db.js';

const COMMENTS_FILE = path.join(DATA_DIR, 'reviews.json');
export const SERIES_SLUGS = ['dexter', 'new-blood', 'original-sin', 'resurrection'];
const MAX_PER_SERIES = 2000;

function readAll() {
  try {
    const raw = fs.readFileSync(COMMENTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${COMMENTS_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, COMMENTS_FILE);
}

export function listReviews(series) {
  const list = readAll()[series] || [];
  const count = list.length;
  const avg = count ? list.reduce((a, r) => a + r.rating, 0) / count : null;
  return { reviews: list, count, avg: avg ? Math.round(avg * 10) / 10 : null };
}

export function addReview({ series, user, text, rating }) {
  const all = readAll();
  const list = all[series] || [];
  const review = {
    id: 'rv_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    userId: user.id,
    author: (user.name || user.email.split('@')[0]).slice(0, 40),
    rating,
    text,
    createdAt: new Date().toISOString()
  };
  all[series] = [review, ...list].slice(0, MAX_PER_SERIES);
  writeAll(all);
  return review;
}

export function deleteReview(series, id) {
  const all = readAll();
  const list = all[series] || [];
  const next = list.filter((r) => r.id !== id);
  if (next.length === list.length) return false;
  all[series] = next;
  writeAll(all);
  return true;
}
