// Runs the built site against an empty temporary database. Needs `npm run build` first.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dexter-api-'));
process.env.DATA_DIR = dir;
const db = await import('../lib/db.js');

let server;
let upstream;

// A stand-in for HDRezka and Cinemar: the site is pointed at it with HDREZKA_ORIGIN, so these
// tests never touch the real sources. Each series answers differently.
const UPSTREAM_PORT = 3299;
function startUpstream() {
  return new Promise((resolve) => {
    upstream = http.createServer((req, res) => {
      const send = (status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'text/html', ...headers }); res.end(body); };
      if (req.url.startsWith('/serialy/6979-')) return send(200, `<html><iframe data-src="http://127.0.0.1:${UPSTREAM_PORT}/player"></iframe></html>`);
      if (req.url.startsWith('/serialy/54895-')) return send(403, '<title>Just a moment...</title>', { 'cf-mitigated': 'challenge' });
      if (req.url.startsWith('/serialy/106344-')) return send(503, 'Service Temporarily Unavailable');
      if (req.url.startsWith('/serialy/106700-')) return send(200, '<html>the page lost its player</html>');
      if (req.url === '/player') return send(200, '<html><head></head><body>Cinemar player</body></html>');
      return send(404, 'not found');
    }).listen(UPSTREAM_PORT, '127.0.0.1', resolve);
  });
}

function verifiedUser(email) {
  const user = db.createUser({ email, password: 'correct horse', name: email.split('@')[0] });
  db.toggleUserVerifiedByAdmin(user.id);
  return user;
}

const post = (url, body, cookie, headers = {}) => fetch(BASE + url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
  body: JSON.stringify(body)
});
// Each login comes from its own address: the per-IP limit (20 per 15 minutes) is for one visitor, not for the whole suite.
let lastIp = 0;
const login = (email, password = 'correct horse') => post('/api/auth/login', { email, password }, null, { 'x-real-ip': `10.1.0.${++lastIp}` });
const cookieOf = (res) => res.headers.getSetCookie().find((c) => c.startsWith('dexterverse_session=')).split(';')[0];

before(async () => {
  assert.ok(fs.existsSync('.next/BUILD_ID'), 'run `npm run build` first');
  await startUpstream();
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    // No mail key: an unverified login must not send a real letter from a test.
    env: { ...process.env, RESEND_API_KEY: '', HDREZKA_ORIGIN: `http://127.0.0.1:${UPSTREAM_PORT}` },
    stdio: 'ignore'
  });
  for (let i = 0; i < 120; i++) {
    try { await fetch(`${BASE}/robots.txt`); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('server did not start');
});

after(async () => {
  upstream?.close();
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

test('email verification never signs in an already verified account', async () => {
  verifiedUser('victim@example.com');
  const byCode = await post('/api/auth/verify-email', { email: 'victim@example.com', code: '000000' });
  assert.equal(byCode.status, 400);
  assert.ok(!byCode.headers.getSetCookie().some((c) => c.startsWith('dexterverse_session=')));

  const byLink = await fetch(`${BASE}/api/auth/verify-email?email=victim@example.com&token=x`, { redirect: 'manual' });
  assert.ok(!byLink.headers.getSetCookie().some((c) => c.startsWith('dexterverse_session=')));
  assert.match(byLink.headers.get('location'), /verification_failed/);
});

test('resend-code answers the same for unknown, verified and pending emails', async () => {
  verifiedUser('known@example.com');
  db.createUser({ email: 'pending@example.com', password: 'correct horse' });
  const bodies = [];
  for (const email of ['ghost@example.com', 'known@example.com', 'pending@example.com']) {
    const res = await post('/api/auth/resend-code', { email });
    assert.equal(res.status, 200);
    bodies.push(JSON.stringify(await res.json()));
  }
  assert.equal(new Set(bodies).size, 1);
});

test('register validates email and password', async () => {
  const reg = (body) => post('/api/auth/register', body);
  assert.equal((await reg({ email: 'no-at-sign', password: 'password1' })).status, 400);
  assert.equal((await reg({ email: 'a@b', password: 'password1' })).status, 400);
  assert.equal((await reg({ email: 'new@example.com', password: '123' })).status, 400);
  assert.equal((await reg({ email: 'new@example.com', password: 'x'.repeat(201) })).status, 400);
  assert.equal((await reg({ email: { $ne: '' }, password: 'password1' })).status, 400);
});

test('favorites: auth, validation, merge with removal', async () => {
  verifiedUser('fav@example.com');
  const cookie = cookieOf(await login('fav@example.com'));
  const now = Date.now();

  assert.equal((await post('/api/favorites', { items: {} })).status, 401);
  assert.equal((await fetch(`${BASE}/api/favorites`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: '{oops' })).status, 400);

  const first = await (await post('/api/favorites', { items: {
    dexter_s1_e1: { on: true, at: now - 1000 },
    'series:new-blood': { on: true, at: now - 1000 },
    dexter_s99_e1: { on: true, at: now },          // no such episode
    'series:other-show': { on: true, at: now }     // no such series
  } }, cookie)).json();
  assert.deepEqual(Object.keys(first.favorites).sort(), ['dexter_s1_e1', 'series:new-blood']);

  // An older copy from another device must not bring a removed favourite back
  await post('/api/favorites', { items: { dexter_s1_e1: { on: false, at: now - 500 } } }, cookie);
  const after = await (await post('/api/favorites', { items: { dexter_s1_e1: { on: true, at: now - 900 } } }, cookie)).json();
  assert.equal(after.favorites.dexter_s1_e1.on, false);

  const pull = await (await post('/api/favorites', {}, cookie)).json();
  assert.deepEqual(pull.favorites, after.favorites);
});

test('progress: auth, unknown episodes dropped, newest record wins', async () => {
  verifiedUser('progress@example.com');
  const cookie = cookieOf(await login('progress@example.com'));
  const now = Date.now();
  const rec = (t, at) => ({ currentTime: t, duration: 3000, percent: Math.round(t / 30), isCompleted: false, updatedAt: at });

  assert.equal((await post('/api/progress', { items: {} })).status, 401);
  const first = await (await post('/api/progress', { items: { dexter_s1_e1: rec(600, now - 1000), dexter_s42_e1: rec(1, now) } }, cookie)).json();
  assert.deepEqual(Object.keys(first.progress), ['dexter_s1_e1']);
  const second = await (await post('/api/progress', { items: { dexter_s1_e1: rec(100, now - 5000) } }, cookie)).json();
  assert.equal(second.progress.dexter_s1_e1.currentTime, 600);
});

test('stream: rejects unknown series, bad numbers and missing episodes before any lookup', async () => {
  const get = (q) => fetch(`${BASE}/api/stream?${q}`);
  assert.equal((await get('series=../../etc&season=1&episode=1')).status, 400);
  assert.equal((await get('series=__proto__&season=1&episode=1')).status, 400);
  assert.equal((await get('series=dexter&season=abc&episode=1')).status, 400);
  assert.equal((await get('series=dexter&season=1&episode=-1')).status, 400);
  assert.equal((await get('series=dexter&season=9&episode=1')).status, 404);
  assert.equal((await get('series=resurrection&season=2&episode=10')).status, 404, 'unreleased episodes have no stream');
  const voices = await (await get('action=voices&series=dexter&season=1')).json();
  assert.equal(voices.success, true);
  assert.ok(Array.isArray(voices.voices));
});

test('clean player page refuses values that are not ids or numbers', async () => {
  assert.equal((await fetch(`${BASE}/api/player/clean?imdb=tt0773262&season=1&episode=1`)).status, 200);
  assert.equal((await fetch(`${BASE}/api/player/clean?imdb=${encodeURIComponent('"</script>')}&season=1&episode=1`)).status, 400);
  assert.equal((await fetch(`${BASE}/api/player/clean?imdb=tt0773262&season=1;x&episode=1`)).status, 400);
});

test('pages: home, series, episode, sitemap and a 404', async () => {
  for (const url of ['/', '/new-blood', '/dexter/season-1/episode-1', '/profile', '/about']) {
    const res = await fetch(BASE + url);
    assert.equal(res.status, 200, url);
    assert.match(await res.text(), /<h1/, `${url} has a heading`);
  }
  assert.equal((await fetch(`${BASE}/dexter/season-9/episode-1`)).status, 404);
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  assert.match(sitemap, /\/dexter\/season-1\/episode-1</);
  assert.doesNotMatch(sitemap, /\/resurrection\/season-2\/episode-10</, 'unreleased episodes stay out of the sitemap');
  const episode = await (await fetch(`${BASE}/dexter/season-1/episode-1`)).text();
  assert.match(episode, /"@type":"TVEpisode"/);
  assert.match(episode, /rel="canonical" href="[^"]*\/dexter\/season-1\/episode-1"/);
});

test('ratings API returns imdb ratings for series and episodes', async () => {
  const res = await fetch(`${BASE}/api/ratings`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.ratings);
  assert.ok(data.ratings.resurrection);
  assert.ok(data.ratings.resurrection.episodes);
  assert.equal(data.ratings.resurrection.episodes['2_1'], '8.8');
  assert.equal(data.ratings.resurrection.episodes['2_2'], '8.7');
  assert.equal(data.ratings.resurrection.episodes['2_3'], '9.2');
  assert.equal(data.ratings.resurrection.episodes['2_4'], null);
});

test('HDRezka route: says why the source is closed, never answers 5xx, remembers the refusal', async () => {
  const probe = (imdb) => fetch(`${BASE}/api/player/hdrezka?probe=1&imdb=${imdb}`);

  const up = await probe('tt0773262');
  assert.equal(up.status, 200);
  assert.deepEqual(await up.json(), { ok: true });

  const cases = [['tt14164730', 'challenge'], ['tt32252772', 'unavailable'], ['tt33043892', 'parse']];
  for (const [imdb, reason] of cases) {
    const res = await probe(imdb);
    assert.equal(res.status, 200, `${reason}: 200, because Cloudflare would hide any 5xx`);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.reason, reason);
    assert.ok(body.message.length > 10);
  }

  // the frame itself: an explanation and a message to the page, in a normal response
  const frame = await fetch(`${BASE}/api/player/hdrezka?imdb=tt14164730&season=1&episode=1`);
  assert.equal(frame.status, 200);
  const html = await frame.text();
  assert.match(html, /"event":"unavailable"/);
  assert.match(html, /"reason":"challenge"/);

  // the working frame is the source's player with our interception in front of it
  const ok = await (await fetch(`${BASE}/api/player/hdrezka?imdb=tt0773262&season=1&episode=1`)).text();
  assert.match(ok, /Cinemar player/);
  assert.match(ok, /\/api\/playlist\/load/);

  // unknown ids are not cache keys: they fall back to the main series
  const unknown = await (await probe('x'.repeat(5000))).json();
  assert.equal(unknown.ok, true);
});

test('HDRezka route answers a refusal from memory, not by asking the source again', async () => {
  const t0 = Date.now();
  for (let i = 0; i < 5; i++) await fetch(`${BASE}/api/player/hdrezka?probe=1&imdb=tt14164730`);
  assert.ok(Date.now() - t0 < 1500, 'five repeats are quick');
});
