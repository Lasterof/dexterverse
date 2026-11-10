import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// DATA_DIR is read when lib/db.js loads, so it is set before the dynamic imports.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dexter-db-'));
process.env.DATA_DIR = dir;
const write = (name, value, d = dir) => fs.writeFileSync(path.join(d, name), typeof value === 'string' ? value : JSON.stringify(value));

write('users.json', [{ id: 'u1', email: 'Old@Example.com', name: 'Old', isVerified: true, favorites: ['x'] }]);
write('sessions.json', { tok1: { userId: 'u1', createdAt: 1, expiresAt: Date.now() + 60000 }, _revoked: { gone: 5 } });
write('reviews.json', { dexter: [{ id: 'new', rating: 10, userId: 'u1' }, { id: 'older', rating: 6, userId: 'u1' }] });
write('page_views.json', [{ id: 'b', visitedAt: '2026-01-02T00:00:00.000Z' }, { id: 'a', visitedAt: '2026-01-01T00:00:00.000Z' }]);
fs.mkdirSync(path.join(dir, 'progress'));
write('u1.json', { dexter_s1_e1: { currentTime: 5 } }, path.join(dir, 'progress'));

const db = await import('./db.js');
const { listReviews, addReview, deleteReview } = await import('./comments.js');
const { getPageViews, recordEvent } = await import('./analytics.js');

after(() => {
  db.getDb().close();
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

test('old JSON data is imported', () => {
  assert.equal(db.findUserByEmail('old@example.com').id, 'u1');
  assert.deepEqual(db.findUserById('u1').favorites, ['x']);
  assert.equal(db.verifySessionToken('tok1').id, 'u1');
  assert.equal(db.verifySessionToken('gone'), null);
  assert.equal(db.getUserProgress('u1').dexter_s1_e1.currentTime, 5);
  const { reviews, avg } = listReviews('dexter');
  assert.deepEqual(reviews.map((r) => r.id), ['new', 'older']);
  assert.equal(avg, 8);
  assert.deepEqual(getPageViews().map((v) => v.id), ['b', 'a']);
});

test('import runs only once', async () => {
  write('users.json', [{ id: 'late', email: 'late@example.com' }]);
  const again = await import('./db.js?second');
  assert.equal(again.findUserById('late'), null);
  again.getDb().close();
});

test('a damaged users.json stops the import instead of starting empty', async () => {
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'dexter-bad-'));
  write('users.json', '{oops', other);
  process.env.DATA_DIR = other;
  const broken = await import('./db.js?damaged');
  process.env.DATA_DIR = dir;
  assert.throws(() => broken.getUsers(), /damaged/);
  fs.rmSync(other, { recursive: true, force: true, maxRetries: 5 });
});

test('a daily backup file is made', () => {
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).some((f) => /^dexterverse_.*\.db$/.test(f)));
});

function verifiedUser(email) {
  const user = db.createUser({ email, password: 'correct horse', name: 'T' });
  db.toggleUserVerifiedByAdmin(user.id);
  return user;
}

test('login checks the password and never returns its hash', () => {
  verifiedUser('login@example.com');
  const user = db.verifyUser(' LOGIN@example.com ', 'correct horse');
  assert.equal(user.email, 'login@example.com');
  assert.equal(user.passwordHash, undefined);
  assert.equal(user.salt, undefined);
  assert.equal(db.verifyUser('login@example.com', 'wrong'), null);
  assert.equal(db.verifyUser('nobody@example.com', 'correct horse'), null);
});

test('one email cannot register twice, whatever the case', () => {
  db.createUser({ email: 'twice@example.com', password: 'password1' });
  assert.throws(() => db.createUser({ email: 'TWICE@example.com', password: 'password1' }), /уже существует/);
});

test('email code: right code verifies, five wrong tries burn it', () => {
  const email = 'code@example.com';
  db.createUser({ email, password: 'password1' });
  const { code } = db.generateNewVerificationCode(email);
  const wrong = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < 4; i++) assert.throws(() => db.verifyEmailCode(email, wrong), /Неверный код/);
  assert.throws(() => db.verifyEmailCode(email, wrong), /Слишком много/);
  assert.throws(() => db.verifyEmailCode(email, code), /недействителен/);
  const fresh = db.generateNewVerificationCode(email);
  assert.equal(db.verifyEmailCode(email, fresh.code).isVerified, true);
});

test('a verified account cannot be entered through email verification', () => {
  const email = 'taken@example.com';
  verifiedUser(email);
  // Before the fix both calls returned the user, and the routes turned that into a session.
  assert.throws(() => db.verifyEmailCode(email, '000000'), /уже подтверждена/);
  assert.throws(() => db.verifyEmailToken(email, 'anything'), /уже подтверждена/);
  assert.throws(() => db.generateNewVerificationCode(email), /уже подтверждена/);
});

test('email link: only the issued token verifies', () => {
  const email = 'link@example.com';
  db.createUser({ email, password: 'password1' });
  const { token } = db.generateNewVerificationCode(email);
  assert.throws(() => db.verifyEmailToken(email, 'wrong'), /Недействительная/);
  assert.throws(() => db.verifyEmailToken(email, ''), /Недействительная/);
  assert.equal(db.verifyEmailToken(email, token).isVerified, true);
});

test('favourites are stored per user and removed with the account', () => {
  const { id } = verifiedUser('favs@example.com');
  assert.deepEqual(db.getUserFavorites(id), {});
  db.saveUserFavorites(id, { dexter_s1_e1: { on: true, at: 5 } });
  assert.deepEqual(db.getUserFavorites(id), { dexter_s1_e1: { on: true, at: 5 } });
  db.deleteUserByAdmin(id);
  assert.deepEqual(db.getUserFavorites(id), {});
});

test('expired sessions and long-revoked tokens are pruned, live ones stay', async () => {
  const { id } = verifiedUser('prune@example.com');
  const live = db.createSessionToken(id);
  const conn = db.getDb();
  conn.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run('dead', id, 1, 2);
  conn.prepare('INSERT INTO revoked_tokens (token, revoked_at) VALUES (?, ?)').run('ancient', 5);
  conn.prepare('INSERT INTO revoked_tokens (token, revoked_at) VALUES (?, ?)').run('recent', Date.now());

  // A fresh module instance opens the database again and runs the daily maintenance.
  const fresh = await import('./db.js?prune');
  const c = fresh.getDb();
  assert.equal(c.prepare("SELECT 1 FROM sessions WHERE token = 'dead'").get(), undefined);
  assert.equal(c.prepare("SELECT 1 FROM revoked_tokens WHERE token = 'ancient'").get(), undefined);
  assert.ok(c.prepare("SELECT 1 FROM revoked_tokens WHERE token = 'recent'").get());
  assert.equal(fresh.verifySessionToken(live).id, id);
  c.close();
});

test('session token: valid, tampered, revoked', () => {
  const { id } = verifiedUser('session@example.com');
  const token = db.createSessionToken(id);
  assert.equal(db.verifySessionToken(token).id, id);
  assert.equal(db.verifySessionToken(`${token}x`), null);
  db.deleteSessionToken(token);
  assert.equal(db.verifySessionToken(token), null);
});

test('deleting a user removes sessions and history', () => {
  const { id } = verifiedUser('remove@example.com');
  const token = db.createSessionToken(id);
  db.saveUserProgress(id, { a: 1 });
  db.deleteUserByAdmin(id);
  assert.equal(db.findUserById(id), null);
  assert.equal(db.verifySessionToken(token), null);
  assert.deepEqual(db.getUserProgress(id), {});
});

test('reviews: newest first, per series, deletable', () => {
  const user = { id: 'u1', email: 'old@example.com', name: 'Old' };
  const first = addReview({ series: 'new-blood', user, text: 'первый отзыв', rating: 4 });
  const second = addReview({ series: 'new-blood', user, text: 'второй отзыв', rating: 9 });
  let result = listReviews('new-blood');
  assert.deepEqual(result.reviews.map((r) => r.id), [second.id, first.id]);
  assert.equal(result.avg, 6.5);
  assert.equal(listReviews('resurrection').count, 0);
  assert.equal(deleteReview('new-blood', first.id), true);
  assert.equal(deleteReview('new-blood', first.id), false);
  result = listReviews('new-blood');
  assert.equal(result.count, 1);
});

test('analytics: a repeat within the cooldown is not counted twice', () => {
  const event = { url: '/resurrection', ip: '10.0.0.1', userAgent: 'test' };
  assert.equal(recordEvent(event).recorded, true);
  assert.equal(recordEvent(event).recorded, false);
  assert.equal(getPageViews()[0].url, '/resurrection');
});

test('analytics: an excluded IP is hidden and not counted, others stay', () => {
  assert.equal(recordEvent({ url: '/mine', ip: '10.9.9.9', userAgent: 'test' }).recorded, true);
  assert.equal(recordEvent({ url: '/theirs', ip: '10.9.9.8', userAgent: 'test' }).recorded, true);
  db.getDb().prepare('INSERT INTO excluded_ips (ip) VALUES (?)').run('10.9.9.9');

  const urls = getPageViews().map((v) => v.url);
  assert.ok(!urls.includes('/mine'));
  assert.ok(urls.includes('/theirs'));
  assert.ok(urls.includes('/resurrection'));
  // Old events imported without an ip must not vanish.
  assert.ok(getPageViews().some((v) => v.id === 'a'));
  assert.equal(recordEvent({ url: '/again', ip: '10.9.9.9', userAgent: 'test' }).recorded, false);
});
