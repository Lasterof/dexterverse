// Runs the built site against an empty temporary database. Needs `npm run build` first.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dexter-api-'));
process.env.DATA_DIR = dir;
const db = await import('../lib/db.js');

let server;

function verifiedUser(email) {
  const user = db.createUser({ email, password: 'correct horse', name: email.split('@')[0] });
  db.toggleUserVerifiedByAdmin(user.id);
  return user;
}

const post = (url, body, cookie) => fetch(BASE + url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body)
});
const login = (email, password = 'correct horse') => post('/api/auth/login', { email, password });
const cookieOf = (res) => res.headers.getSetCookie().find((c) => c.startsWith('dexterverse_session=')).split(';')[0];

before(async () => {
  assert.ok(fs.existsSync('.next/BUILD_ID'), 'run `npm run build` first');
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    // No mail key: an unverified login must not send a real letter from a test.
    env: { ...process.env, RESEND_API_KEY: '' },
    stdio: 'ignore'
  });
  for (let i = 0; i < 120; i++) {
    try { await fetch(`${BASE}/robots.txt`); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('server did not start');
});

after(async () => {
  server?.kill();
  await new Promise((r) => setTimeout(r, 1000));
  db.getDb().close();
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

test('login: missing fields, wrong password, unverified, success', async () => {
  verifiedUser('ok@example.com');
  db.createUser({ email: 'unverified@example.com', password: 'correct horse' });

  assert.equal((await post('/api/auth/login', { email: 'ok@example.com' })).status, 400);
  assert.equal((await login('ok@example.com', 'wrong')).status, 401);
  assert.equal((await login('nobody@example.com')).status, 401);

  const blocked = await login('unverified@example.com');
  assert.equal(blocked.status, 403);
  assert.equal((await blocked.json()).requiresVerification, true);

  const res = await login('OK@example.com');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.user.passwordHash, undefined);
  assert.equal(body.user.salt, undefined);
  assert.match(res.headers.getSetCookie().join(), /HttpOnly/i);
});

test('session: cookie signs in, logout ends it', async () => {
  verifiedUser('session@example.com');
  const cookie = cookieOf(await login('session@example.com'));
  const me = await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie } })).json();
  assert.equal(me.user.email, 'session@example.com');

  await post('/api/auth/logout', {}, cookie);
  const after = await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie } })).json();
  assert.ok(!after.user);
});

test('login is rate limited per email', async () => {
  verifiedUser('limit@example.com');
  let last;
  for (let i = 0; i < 11; i++) last = await login('limit@example.com', 'wrong');
  assert.equal(last.status, 429);
});

test('reviews: validation, ownership, moderation', async () => {
  verifiedUser('author@example.com');
  verifiedUser('other@example.com');
  const author = cookieOf(await login('author@example.com'));
  const other = cookieOf(await login('other@example.com'));
  const good = { series: 'dexter', text: 'Отличный сериал, пересматриваю', rating: 9 };

  assert.equal((await fetch(`${BASE}/api/reviews?series=nope`)).status, 400);
  assert.equal((await post('/api/reviews', good)).status, 401);
  assert.equal((await post('/api/reviews', { ...good, series: 'nope' }, author)).status, 400);
  assert.equal((await post('/api/reviews', { ...good, text: 'коротко' }, author)).status, 400);
  assert.equal((await post('/api/reviews', { ...good, rating: 11 }, author)).status, 400);

  const created = await (await post('/api/reviews', good, author)).json();
  assert.equal(created.review.own, true);
  assert.equal(created.review.userId, undefined);

  const asOther = await (await fetch(`${BASE}/api/reviews?series=dexter`, { headers: { cookie: other } })).json();
  assert.equal(asOther.count, 1);
  assert.equal(asOther.reviews[0].own, false);
  assert.equal(asOther.reviews[0].userId, undefined);

  const del = (cookie) => fetch(`${BASE}/api/reviews?series=dexter&id=${created.review.id}`, { method: 'DELETE', headers: { cookie } });
  assert.equal((await del(other)).status, 403);
  assert.equal((await del(author)).status, 200);
  assert.equal((await del(author)).status, 404);
});

test('reviews are limited to five per hour', async () => {
  verifiedUser('spam@example.com');
  const cookie = cookieOf(await login('spam@example.com'));
  const good = { series: 'new-blood', text: 'Отзыв для проверки лимита', rating: 7 };
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/reviews', good, cookie)).status, 200);
  assert.equal((await post('/api/reviews', good, cookie)).status, 429);
});
