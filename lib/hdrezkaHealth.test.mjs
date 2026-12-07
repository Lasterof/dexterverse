import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyUpstream, reasonMessage, UpstreamError } from './hdrezkaHealth.js';
import { isServerDown, markServerDown, clearServerDown, pickFallback, DOWN_FOR_MS } from './serverHealth.js';

test('a Cloudflare challenge is recognised by header and by page text, whatever the status', () => {
  assert.deepEqual(classifyUpstream({ status: 403, mitigated: 'challenge' }), { ok: false, reason: 'challenge' });
  assert.deepEqual(classifyUpstream({ status: 200, body: '<title>Just a moment...</title>' }), { ok: false, reason: 'challenge' });
  assert.deepEqual(classifyUpstream({ status: 503, body: '<script src="/cdn-cgi/challenge-platform/h/b"></script>' }), { ok: false, reason: 'challenge' });
});

test('other failures get a reason; success is ok', () => {
  assert.deepEqual(classifyUpstream({ status: 200, body: '<iframe>' }), { ok: true });
  assert.equal(classifyUpstream({ status: 403 }).reason, 'blocked');
  assert.equal(classifyUpstream({ status: 429 }).reason, 'blocked');
  assert.equal(classifyUpstream({ status: 404 }).reason, 'moved');
  assert.equal(classifyUpstream({ status: 301 }).reason, 'moved');
  assert.equal(classifyUpstream({ status: 503, body: '<html>503 Service Temporarily Unavailable</html>' }).reason, 'unavailable');
  assert.equal(classifyUpstream({ status: 502 }).reason, 'unavailable');
  assert.equal(classifyUpstream({ timedOut: true }).reason, 'timeout');
  assert.equal(classifyUpstream().reason, 'unavailable');
});

test('every reason has a message, unknown ones fall back', () => {
  for (const r of ['challenge', 'blocked', 'moved', 'timeout', 'unavailable', 'parse']) assert.ok(reasonMessage(r).length > 10, r);
  assert.equal(reasonMessage('???'), reasonMessage('unavailable'));
  assert.equal(new UpstreamError('challenge', 'x').reason, 'challenge');
});

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('a server marked down stays down for a few minutes only', () => {
  const s = memory();
  assert.equal(isServerDown('hdrezka', 1000, s), false);
  markServerDown('hdrezka', 1000, s);
  assert.equal(isServerDown('hdrezka', 1000 + DOWN_FOR_MS - 1, s), true);
  assert.equal(isServerDown('hdrezka', 1000 + DOWN_FOR_MS, s), false);
  assert.equal(isServerDown('dexter_clean', 1500, s), false);
  clearServerDown('hdrezka', s);
  assert.equal(isServerDown('hdrezka', 1500, s), false);
});

test('storage that is broken or missing never throws', () => {
  const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  assert.equal(isServerDown('x', 1, broken), false);
  assert.doesNotThrow(() => markServerDown('x', 1, broken));
  assert.doesNotThrow(() => clearServerDown('x', broken));
  assert.equal(isServerDown('x', 1, null), false);
  assert.equal(isServerDown('x', 1, { getItem: () => 'not json' }), false);
});

test('pickFallback follows the preference, skips the failed and the down, and may find nothing', () => {
  const s = memory();
  const pref = ['dexter_clean', 'dexter_mirror'];
  const all = ['hdrezka', 'dexter_mirror', 'dexter_clean'];
  assert.equal(pickFallback(pref, all, 'hdrezka', 1, s), 'dexter_clean');
  markServerDown('dexter_clean', 1, s);
  assert.equal(pickFallback(pref, all, 'hdrezka', 2, s), 'dexter_mirror');
  assert.equal(pickFallback(pref, ['hdrezka', 'dexter_clean'], 'hdrezka', 2, s), null);
  assert.equal(pickFallback(pref, all, 'dexter_mirror', 2, s), null, 'the failed server is never its own fallback');
});
