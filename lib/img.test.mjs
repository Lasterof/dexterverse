import test from 'node:test';
import assert from 'node:assert/strict';
import { img } from './img.js';

const still = 'https://image.tmdb.org/t/p/w500/abc.jpg';
const source = (out) => new URL(out).searchParams.get('url');

test('img: empty and foreign URLs pass through', () => {
  assert.equal(img('', 500), '');
  assert.equal(img(undefined, 500), '');
  assert.equal(img('/dexter-avatar.png', 64), '/dexter-avatar.png');
});

test('img: TMDB goes through the CDN as webp at the asked width', () => {
  const out = new URL(img(still, 300));
  assert.equal(out.origin, 'https://wsrv.nl');
  assert.equal(out.searchParams.get('w'), '300');
  assert.equal(out.searchParams.get('output'), 'webp');
  assert.equal(source(img(still, 300)), still, 'a smaller size keeps the stored file');
  assert.equal(source(img(still, 500)), still);
});

test('img: a wider request takes the original instead of stretching the stored size', () => {
  assert.equal(source(img(still, 1280)), 'https://image.tmdb.org/t/p/original/abc.jpg');
  assert.equal(source(img('https://image.tmdb.org/t/p/original/x.jpg', 1920)), 'https://image.tmdb.org/t/p/original/x.jpg');
  assert.equal(source(img(still)), still, 'no width: no change');
});
