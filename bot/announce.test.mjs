// Run: node --test bot/announce.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickNew, announcementText } from './announce.mjs';

test('only episodes not announced yet', () => {
  assert.deepEqual(pickNew([{ id: '2x2' }, { id: '2x3' }], ['2x2']), [{ id: '2x3' }]);
});

test('text links to the site, escapes the name, hides placeholder names', () => {
  const t = announcementText({ season: 2, episode: 3, name: 'A<b>&', url: 'https://x/y' });
  assert.match(t, /2 сезон, 3 серия «A&lt;b&gt;&amp;»/);
  assert.match(t, /href="https:\/\/x\/y"/);
  assert.doesNotMatch(announcementText({ season: 2, episode: 4, name: 'Эпизод 4', url: 'u' }), /«/);
});
