import test from 'node:test';
import assert from 'node:assert/strict';
import { getEpisodeStatus, formatReleaseDate, nextEpisode, RELEASE_SCHEDULE } from './voices.js';

test('finished series are always released', () => {
  assert.deepEqual(getEpisodeStatus('dexter', 4, 12), { isReleased: true, isNext: false });
  assert.deepEqual(getEpisodeStatus('resurrection', 1, 10), { isReleased: true, isNext: false });
});

test('an airing season opens episode by episode', () => {
  const plan = RELEASE_SCHEDULE.resurrection[2];
  const last = plan.releasedThrough;
  assert.equal(getEpisodeStatus('resurrection', 2, last).isReleased, true);

  const upcoming = getEpisodeStatus('resurrection', '2', String(last + 1));
  assert.equal(upcoming.isReleased, false);
  assert.equal(upcoming.isNext, true);
  assert.equal(upcoming.fullReleaseDate, formatReleaseDate(plan.dates[last + 1]).full);

  const later = getEpisodeStatus('resurrection', 2, last + 2);
  assert.equal(later.isReleased, false);
  assert.equal(later.isNext, false);
});

test('formatReleaseDate', () => {
  assert.deepEqual(formatReleaseDate('2026-11-13'), { short: '13 ноября', full: '13 ноября 2026' });
  assert.deepEqual(formatReleaseDate('2027-01-01'), { short: '1 января', full: '1 января 2027' });
  assert.equal(formatReleaseDate(undefined).short, 'скоро');
  assert.equal(formatReleaseDate('2026-13-40').short, 'скоро');
});

test('nextEpisode crosses seasons and stops at unreleased episodes', () => {
  const seasons = { 1: [{ episode_number: 1, name: 'a' }, { episode_number: 2, name: 'b' }], 2: [{ episode_number: 1, name: 'c' }] };
  assert.deepEqual(nextEpisode('dexter', seasons, 1, 1), { season: 1, episode: 2, name: 'b' });
  assert.deepEqual(nextEpisode('dexter', seasons, 1, 2), { season: 2, episode: 1, name: 'c' });
  assert.equal(nextEpisode('dexter', seasons, 2, 1), null);

  const airing = { 2: Array.from({ length: 10 }, (_, i) => ({ episode_number: i + 1, name: `e${i + 1}` })) };
  const last = RELEASE_SCHEDULE.resurrection[2].releasedThrough;
  assert.equal(nextEpisode('resurrection', airing, 2, last), null);
  assert.equal(nextEpisode('resurrection', airing, 2, last - 1).episode, last);
});
