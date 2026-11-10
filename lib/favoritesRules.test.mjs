import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeFavorites, mergeFavorites, activeFavorites, episodeFavKey, seriesFavKey, parseEpisodeFavKey, MAX_FAVORITES } from './favoritesRules.js';

const NOW = 1_800_000_000_000;

test('sanitizeFavorites keeps only known keys and clean fields', () => {
  const clean = sanitizeFavorites({
    dexter_s1_e1: { on: true, at: NOW - 5, extra: '<script>' },
    'series:new-blood': { on: false, at: NOW - 1 },
    'series:breaking-bad': { on: true, at: 1 },
    'dexter_s1_e1; DROP TABLE': { on: true, at: 1 },
    __proto__: { on: true, at: 1 },
    dexter_s2_e1: 'yes',
    dexter_s3_e1: { on: 'true', at: 'soon' }
  }, NOW);
  assert.deepEqual(clean, {
    dexter_s1_e1: { on: true, at: NOW - 5 },
    'series:new-blood': { on: false, at: NOW - 1 },
    dexter_s3_e1: { on: false, at: 0 }
  });
});

test('sanitizeFavorites: unknown episodes, future clocks, non-objects, size cap', () => {
  assert.deepEqual(sanitizeFavorites({ dexter_s9_e1: { on: true, at: 1 } }, NOW, (slug, s) => s <= 8), {});
  assert.equal(sanitizeFavorites({ dexter_s1_e1: { on: true, at: NOW + 999_999 } }, NOW).dexter_s1_e1.at, NOW);
  assert.deepEqual(sanitizeFavorites(null, NOW), {});
  assert.deepEqual(sanitizeFavorites(['dexter_s1_e1'], NOW), {});

  const many = {};
  for (let s = 1; s <= 9; s++) for (let e = 1; e <= 99; e++) many[`dexter_s${s}_e${e}`] = { on: true, at: 1 };
  assert.equal(Object.keys(sanitizeFavorites(many, NOW)).length, MAX_FAVORITES);
});

test('mergeFavorites: the newest change wins, including a removal', () => {
  const server = { a: { on: true, at: 10 }, b: { on: true, at: 10 } };
  const merged = mergeFavorites(server, { a: { on: false, at: 20 }, b: { on: false, at: 5 }, c: { on: true, at: 1 } });
  assert.deepEqual(merged, { a: { on: false, at: 20 }, b: { on: true, at: 10 }, c: { on: true, at: 1 } });
  assert.deepEqual(mergeFavorites(undefined, undefined), {});
});

test('activeFavorites lists switched-on keys of one kind, newest first', () => {
  const map = {
    [episodeFavKey('dexter', 1, 1)]: { on: true, at: 1 },
    [episodeFavKey('dexter', '4', '12')]: { on: true, at: 9 },
    [episodeFavKey('dexter', 2, 2)]: { on: false, at: 99 },
    [seriesFavKey('new-blood')]: { on: true, at: 5 }
  };
  assert.deepEqual(activeFavorites(map), ['dexter_s4_e12', 'dexter_s1_e1']);
  assert.deepEqual(activeFavorites(map, 'series'), ['series:new-blood']);
  assert.deepEqual(activeFavorites(null), []);
});

test('parseEpisodeFavKey', () => {
  assert.deepEqual(parseEpisodeFavKey('original-sin_s1_e10'), { slug: 'original-sin', season: 1, episode: 10 });
  assert.equal(parseEpisodeFavKey('series:dexter'), null);
});
