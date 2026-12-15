// Shared by the browser tests: a built site on a temporary database, a browser, and local stand-ins
// for everything the pages load from other hosts (video, stills), so a run needs no network.
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MEDIA = path.join(here, '..', 'fixtures', 'media');
const TYPES = { '.mp4': 'video/mp4', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.vtt': 'text/vtt', '.jpg': 'image/jpeg' };

/** Playwright from the project, or from the global npm folder. Returns null when it is not installed. */
export async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {}
  try {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    return createRequire(path.join(globalRoot, 'x.js'))('playwright');
  } catch {
    return null;
  }
}

/** Starts `next start` on its own port and data directory. Needs `npm run build` first. */
export async function startSite(port) {
  if (!fs.existsSync('.next/BUILD_ID')) throw new Error('run `npm run build` first');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dexter-e2e-'));
  process.env.DATA_DIR = dataDir;
  const db = await import('../../lib/db.js');
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
    env: { ...process.env, DATA_DIR: dataDir, RESEND_API_KEY: '' }, // no mail key: a test must never send a real letter
    stdio: 'ignore'
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    try { await fetch(`${base}/robots.txt`); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
    if (i === 119) throw new Error('server did not start');
  }
  return {
    base,
    db,
    async stop() {
      server.kill();
      await new Promise((r) => setTimeout(r, 800));
      try { db.getDb().close(); } catch {}
      fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5 });
    }
  };
}

function serveFile(route, file) {
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  const range = /bytes=(\d*)-(\d*)/.exec(route.request().headers().range || '');
  if (!range) return route.fulfill({ status: 200, headers: { 'Content-Type': type, 'Accept-Ranges': 'bytes' }, body: fs.readFileSync(file) });
  const start = range[1] ? Number(range[1]) : 0;
  const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  const buf = Buffer.alloc(end - start + 1);
  const fd = fs.openSync(file, 'r');
  fs.readSync(fd, buf, 0, buf.length, start);
  fs.closeSync(fd);
  return route.fulfill({
    status: 206,
    headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': String(buf.length) },
    body: buf
  });
}

/**
 * stream: 'mp4' | 'hls' | { status } for a failing lookup. subtitles: whether the stream has tracks.
 * The real /api/stream is not called for episodes: it would go to an upstream host.
 */
export async function mockMedia(page, { stream = 'mp4', subtitles = true, rezka = 'challenge' } = {}) {
  await mockRezka(page, rezka);
  await page.route('**/__media/**', (route) => serveFile(route, path.join(MEDIA, new URL(route.request().url()).pathname.replace('/__media/', ''))));
  const still = fs.readFileSync(path.join(MEDIA, 'still.jpg'));
  const image = (route) => route.fulfill({ status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' }, body: still });
  await page.route('https://wsrv.nl/**', image);
  await page.route('https://image.tmdb.org/**', image);
  await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>trailer</title>' }));
  await page.route(/\/api\/stream\?/, (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('action')) return route.continue();
    if (typeof stream === 'object') {
      return route.fulfill({ status: stream.status, contentType: 'application/json', body: JSON.stringify({ success: false, error: `Upstream returned ${stream.status}` }) });
    }
    const body = { success: true, source: 'test', voice: url.searchParams.get('voice') || 'tvshows' };
    if (stream === 'hls') body.hls = '/__media/hls/master.m3u8';
    else body.mp4 = '/__media/video.mp4';
    body.cc = subtitles ? [{ lang: 'Русские субтитры', url: '/__media/ru.vtt' }, { lang: 'English Subtitles', url: '/__media/en.vtt' }] : [];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

/**
 * The HDRezka route, without the real source behind it.
 * 'up': answers and serves a frame. 'challenge' / 'unavailable': the probe says the source is closed.
 * 'late': the probe says yes but the frame itself reports that the source closed since.
 * 'hang': the probe never answers.
 */
export async function mockRezka(page, mode = 'challenge') {
  await page.route('**/api/player/hdrezka**', (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('probe') === '1') {
      if (mode === 'hang') return; // left open on purpose: the page must give up by itself
      if (mode === 'up' || mode === 'late') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, reason: mode, message: 'stub' }) });
    }
    const body = mode === 'late'
      ? '<title>closed</title><script>parent.postMessage({event:"unavailable",source:"hdrezka",reason:"challenge"},location.origin)</script>'
      : '<title>hdrezka stub</title><body style="background:#123">HDRezka stub</body>';
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
  });
}

/**
 * The mirror's upstream player (fetched by the browser from api.kinogram.best and friends), replaced by a page
 * with a button that asks for fullscreen and reports the browser's answer to the parent.
 */
export async function mockMirrorUpstream(page) {
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#123">
<script>var makePlayer = 1;</script><video width="640" height="360"></video>
<button id="fs" style="font-size:30px">FULLSCREEN</button>
<script>
document.getElementById('fs').addEventListener('click', function () {
  var el = document.documentElement;
  Promise.resolve((el.requestFullscreen || el.webkitRequestFullscreen).call(el)).then(
    function () { parent.postMessage({ fs: 'ok' }, '*'); },
    function (e) { parent.postMessage({ fs: 'fail', why: String(e && e.message) }, '*'); });
});
</script></body></html>`;
  await page.route(/https:\/\/api\.(kinogram\.best|embess\.ws|delivembd\.ws)\/.*/, (route) => route.fulfill({
    status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: html
  }));
}

/** Collects what would show up as a red line in DevTools, minus requests the test itself blocks. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text().slice(0, 300)}`);
  });
  return errors;
}

export const video = (page) => page.evaluate(() => {
  const v = document.querySelector('#player video');
  return v ? { t: v.currentTime, d: v.duration, paused: v.paused, muted: v.muted, height: v.videoHeight } : null;
});

export const playing = (page, after = 0.5) => page.waitForFunction(
  (min) => { const v = document.querySelector('#player video'); return v && !v.paused && v.currentTime > min; },
  after,
  { timeout: 20000 }
);

export const DESKTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };
