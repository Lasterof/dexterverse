// Run: node --test lib/progress.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProgress, mergeProgress } from './progress.js';

test('newest record wins, ties keep the existing one', () => {
  const a = { k: { updatedAt: 5, percent: 10 }, old: { updatedAt: 1 } };
  const b = { k: { updatedAt: 9, percent: 80 }, old: { updatedAt: 1, percent: 99 }, added: { updatedAt: 2 } };
  const m = mergeProgress(a, b);
  assert.equal(m.k.percent, 80);
  assert.equal(m.old.percent, undefined);
  assert.ok(m.added);
});

test('sanitize drops bad keys and unknown fields, clamps numbers and future dates', () => {
  const out = sanitizeProgress({
    'dexter_s1_e2': { currentTime: 100.4, duration: 3000, percent: 500, isCompleted: 'yes', updatedAt: 9999, evil: 1, voice: '<x>' },
    '../../etc_s1_e1': { updatedAt: 1 },
    'unknown_s1_e1': { updatedAt: 1 },
    'dexter_s1_e3': 'nope'
  }, 1000);
  assert.deepEqual(Object.keys(out), ['dexter_s1_e2']);
  assert.deepEqual(out.dexter_s1_e2, {
    seriesSlug: 'dexter', season: 1, episode: 2, voice: undefined,
    currentTime: 100, duration: 3000, percent: 100, isCompleted: false, updatedAt: 1000
  });
});

test('sanitize rejects non-objects and episodes that do not exist', () => {
  assert.deepEqual(sanitizeProgress(null, 1), {});
  assert.deepEqual(sanitizeProgress([1], 1), {});
  assert.deepEqual(sanitizeProgress({ 'dexter_s99_e1': { updatedAt: 1 } }, 1, () => false), {});
});
