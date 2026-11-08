// Run: node --test lib/search.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchEpisodes } from './search.js';

const data = {
  dexter: { name: 'Декстер', seasons: {
    1: [{ episode_number: 2, name: 'Крокодиловы слёзы', overview: 'Убийца' }, { episode_number: 5, name: 'Другая', overview: 'крокодил в сюжете' }],
    3: [{ episode_number: 5, name: 'Третья', overview: '' }]
  } },
  'new-blood': { name: 'Новая кровь', seasons: { 1: [{ episode_number: 5, name: 'Снег', overview: '' }] } }
};
const ids = (r) => r.map((x) => `${x.slug}:${x.season}x${x.episode}`);

test('name matches rank above plot matches', () => {
  assert.deepEqual(ids(searchEpisodes(data, 'крокодил')), ['dexter:1x2', 'dexter:1x5']);
});
test('ё and е are the same, all words must match', () => {
  assert.deepEqual(ids(searchEpisodes(data, 'СЛЕЗЫ крокод')), ['dexter:1x2']);
  assert.deepEqual(searchEpisodes(data, 'слезы снег'), []);
});
test('season and episode numbers work across series', () => {
  assert.deepEqual(ids(searchEpisodes(data, '3x05')), ['dexter:3x5']);
  assert.deepEqual(ids(searchEpisodes(data, '1 сезон 5 серия')), ['dexter:1x5', 'new-blood:1x5']);
});
test('too short query and limit', () => {
  assert.deepEqual(searchEpisodes(data, 'к'), []);
  assert.equal(searchEpisodes(data, 'крокодил', 1).length, 1);
});
