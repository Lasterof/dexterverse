// Run: node --test lib/voices.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextEpisode } from './voices.js';

const ep = (n) => ({ episode_number: n, name: `E${n}` });
const seasons = { 1: [ep(1), ep(2)], 2: [ep(1), ep(2), ep(3)] };

test('next episode in the same season', () => {
  assert.deepEqual(nextEpisode('dexter', seasons, 1, 1), { season: 1, episode: 2, name: 'E2' });
});
test('rolls over to the next season', () => {
  assert.deepEqual(nextEpisode('dexter', seasons, 1, 2), { season: 2, episode: 1, name: 'E1' });
});
test('null after the last episode', () => {
  assert.equal(nextEpisode('dexter', seasons, 2, 3), null);
});
test('null when the next episode is not released', () => {
  assert.equal(nextEpisode('resurrection', seasons, 2, 2), null);
});
