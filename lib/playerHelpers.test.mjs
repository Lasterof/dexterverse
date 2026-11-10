import test from 'node:test';
import assert from 'node:assert/strict';
import { pickAudioTrack, qualityLabel, qualityChoices, subtitleChoices, defaultSubtitle, describeFailure, cleanVtt } from './playerHelpers.js';

test('pickAudioTrack: by name, by language, by position', () => {
  const named = [{ name: 'NovaFilm', lang: 'ru' }, { name: 'Fox Crime', lang: 'ru' }, { name: 'Eng.Original', lang: 'en' }];
  assert.equal(pickAudioTrack(named, 'tvshows'), 0);
  assert.equal(pickAudioTrack(named, 'fox'), 1);
  assert.equal(pickAudioTrack(named, 'original'), 2);

  const bare = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
  assert.equal(pickAudioTrack(bare, 'fox'), 1);
  assert.equal(pickAudioTrack(bare, 'original'), 2);
  assert.equal(pickAudioTrack([{ name: 'only' }], 'fox'), 0, 'never points past the list');
  assert.equal(pickAudioTrack([], 'fox'), -1);
  assert.equal(pickAudioTrack(undefined, 'fox'), -1);
});

test('qualityLabel', () => {
  assert.equal(qualityLabel(1080), '1080p Full HD');
  assert.equal(qualityLabel(720), '720p HD');
  assert.equal(qualityLabel(480), '480p');
  assert.equal(qualityLabel(0), '');
  assert.equal(qualityLabel(undefined), '');
});

test('qualityChoices: nothing to choose from a single rendition', () => {
  assert.deepEqual(qualityChoices([{ height: 1080 }]), []);
  assert.deepEqual(qualityChoices([]), []);
  assert.deepEqual(qualityChoices([{ height: 0 }, { height: 0 }]), [], 'audio-only levels are not qualities');
});

test('qualityChoices: auto first, best first, one entry per height, original indexes kept', () => {
  const choices = qualityChoices([{ height: 480, bitrate: 1 }, { height: 1080, bitrate: 5 }, { height: 720, bitrate: 3 }, { height: 1080, bitrate: 8 }]);
  assert.deepEqual(choices.map((c) => c.html), ['Авто', '1080p Full HD', '720p HD', '480p']);
  assert.deepEqual(choices.map((c) => c.level), [-1, 3, 2, 0], 'the higher bitrate wins a tie');
  assert.equal(choices[0].default, true);
});

test('subtitleChoices drops empty and duplicate tracks', () => {
  const list = subtitleChoices([{ lang: 'Русские субтитры', url: '/a.vtt' }, { lang: 'Копия', url: '/a.vtt' }, { lang: 'Пусто' }, { title: 'English', url: ' /b.vtt ' }, null]);
  assert.deepEqual(list, [{ label: 'Русские субтитры', url: '/a.vtt' }, { label: 'English', url: '/b.vtt' }]);
  assert.deepEqual(subtitleChoices(undefined), []);
});

test('defaultSubtitle', () => {
  const choices = [{ label: 'English Subtitles', url: '/en.vtt' }, { label: 'Русские субтитры', url: '/ru.vtt' }];
  assert.equal(defaultSubtitle(choices, { voice: 'tvshows' }), null, 'a dub starts without subtitles');
  assert.equal(defaultSubtitle(choices, { voice: 'original' }).url, '/ru.vtt');
  assert.equal(defaultSubtitle(choices, { voice: 'tvshows', preferred: 'English Subtitles' }).url, '/en.vtt');
  assert.equal(defaultSubtitle(choices, { voice: 'original', preferred: '' }), null, 'an explicit "off" is respected');
  assert.equal(defaultSubtitle(choices, { voice: 'original', preferred: 'Deutsch' }).url, '/ru.vtt', 'falls back when the saved track is absent');
  assert.equal(defaultSubtitle([], { voice: 'original' }), null);
});

test('describeFailure maps causes to messages the viewer can act on', () => {
  assert.equal(describeFailure({ offline: true, status: 500 }).code, 'offline');
  assert.equal(describeFailure({ status: 410 }).code, 'gone');
  assert.equal(describeFailure({ status: 410 }).canRetry, false);
  assert.equal(describeFailure({ status: 404 }).code, 'missing');
  assert.equal(describeFailure({ status: 502 }).code, 'unavailable');
  assert.equal(describeFailure({ kind: 'playback' }).canRetry, true);
  assert.equal(describeFailure({ kind: 'nonsense' }).code, 'unavailable');
  assert.equal(describeFailure().code, 'unavailable');
});

test('cleanVtt removes inline styling tags only', () => {
  assert.equal(cleanVtt('<i>Tonight</i> is <font color="#fff">the</font> night <v Dexter>'), 'Tonight is the night <v Dexter>');
  assert.equal(cleanVtt(null), '');
});
