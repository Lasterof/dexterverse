// The player on real (tiny) video files, in a real browser. Needs `npm run build` and Playwright.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadPlaywright, startSite, mockMedia, mockMirrorUpstream, watchErrors, video, playing, DESKTOP } from './helpers.mjs';

const pw = await loadPlaywright();
const skip = pw ? false : 'Playwright is not installed';
let site;
let browser;

before(async () => {
  if (skip) return;
  site = await startSite(3197);
  browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

async function open(path, media) {
  const context = await browser.newContext({ viewport: DESKTOP });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await mockMedia(page, media);
  await page.goto(site.base + path, { waitUntil: 'domcontentloaded' });
  return { page, errors, close: () => context.close() };
}
const settingsList = async (page) => (await page.locator('#player .art-setting-item').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
const openSettings = async (page) => {
  await page.mouse.move(720, 400);
  await page.locator('#player .art-control-setting').click();
  await page.waitForTimeout(300);
};

test('mp4: cover, keys, seeking, subtitles, honest settings', { skip }, async () => {
  const { page, errors, close } = await open('/dexter/season-1/episode-11');
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page);

  // Keys must work straight after the cover click, without a second click on the video
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(250);
  assert.equal((await video(page)).paused, true, 'K pauses');
  await page.keyboard.press('KeyK');
  await playing(page);

  const before = (await video(page)).t;
  await page.keyboard.press('KeyL');
  await page.waitForTimeout(500);
  const forward = (await video(page)).t - before;
  assert.ok(forward > 8 && forward < 13, `L seeks +10 s (moved ${forward.toFixed(1)})`);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(500);
  assert.ok((await video(page)).t < before + forward - 7, 'J seeks back');

  await page.keyboard.press('KeyM');
  await page.waitForTimeout(150);
  assert.equal((await video(page)).muted, true, 'M mutes');
  await page.keyboard.press('KeyM');

  await page.keyboard.press('Digit5');
  await page.waitForTimeout(500);
  const half = await video(page);
  assert.ok(Math.abs(half.t - half.d / 2) < 3, `5 jumps to the middle (${half.t.toFixed(1)} of ${half.d})`);

  // A click on the bar lands where the pointer is
  await page.mouse.move(720, 400);
  const bar = await page.locator('#player .art-control-progress').boundingBox();
  await page.mouse.click(bar.x + bar.width * 0.25, bar.y + bar.height / 2);
  await page.waitForTimeout(600);
  const quarter = await video(page);
  assert.ok(Math.abs(quarter.t - quarter.d * 0.25) < 2.5, `bar click at 25% (${quarter.t.toFixed(1)})`);

  // Subtitles: only the tracks the stream has; C turns the Russian one on with tags stripped
  assert.deepEqual(
    await page.locator('#player .art-control-cc-subtitles .art-selector-item').allInnerTexts(),
    ['Выключены', 'Русские субтитры', 'English Subtitles']
  );
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(700);
  assert.equal((await page.locator('#player .art-subtitle').innerText()).trim(), 'Сегодня та самая ночь');

  // One rendition: no quality menu, and the badge shows what the file really is
  await openSettings(page);
  assert.ok(!(await settingsList(page)).join('|').includes('Качество'), 'no quality entry for a single-rendition file');
  assert.equal(await page.locator('#player h2 + span').innerText(), '360p');
  assert.deepEqual(errors, []);
  await close();
});

test('no subtitle control when the stream has no subtitles', { skip }, async () => {
  const { page, close } = await open('/dexter/season-1/episode-4', { subtitles: false });
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page);
  assert.equal(await page.locator('#player .art-control-cc-subtitles').count(), 0);
  await close();
});

test('progress is saved, offered on the cover, resumed, and can be restarted', { skip }, async () => {
  const { page, close } = await open('/dexter/season-1/episode-11');
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page);
  await page.keyboard.press('Digit4');
  await page.waitForTimeout(5200);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dexter_watch_history') || '{}').dexter_s1_e11);
  assert.ok(saved && saved.currentTime > 10 && !saved.isCompleted, `saved at ${saved?.currentTime}`);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#player button[data-cover="resume"]').click();
  await playing(page, 5);
  assert.ok((await video(page)).t >= saved.currentTime - 2, 'continues from the saved second');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#player button:has-text("С начала")').click();
  await playing(page, 0.2);
  assert.ok((await video(page)).t < 5, 'start over begins at zero');
  await close();
});

test('at the end the next episode is offered, opens and starts; the finished one is marked watched', { skip }, async () => {
  const { page, close } = await open('/dexter/season-1/episode-11');
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page);
  await page.evaluate(() => { const v = document.querySelector('#player video'); v.currentTime = v.duration - 1.5; });
  const layer = page.locator('#player .art-layer-next-episode');
  await layer.waitFor({ timeout: 15000 });
  assert.match(await layer.locator('[data-name]').innerText(), /^1×12 · /);
  await layer.locator('[data-act="go"]').click();
  await page.waitForURL('**/dexter/season-1/episode-12');
  await playing(page);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('dexter_watch_history')).dexter_s1_e11.isCompleted), true);
  await close();
});

test('auto-next can be switched off in the settings', { skip }, async () => {
  const { page, close } = await open('/dexter/season-1/episode-1');
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page);
  await openSettings(page);
  await page.locator('#player .art-setting-item', { hasText: 'Следующая серия сама' }).click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('dexter_player_prefs')).autoNext), false);
  await page.evaluate(() => { const v = document.querySelector('#player video'); v.currentTime = v.duration - 1; });
  await page.waitForFunction(() => document.querySelector('#player video').ended, null, { timeout: 15000 });
  await page.waitForTimeout(800);
  assert.equal(await page.locator('#player .art-layer-next-episode').count(), 0);
  await close();
});

test('HLS: the quality menu lists the real renditions and picking one switches the video', { skip }, async () => {
  const { page, errors, close } = await open('/dexter/season-1/episode-2', { stream: 'hls' });
  await page.locator('#player button[data-cover="play"]').click();
  await playing(page, 1);
  await openSettings(page);
  await page.locator('#player .art-setting-item', { hasText: 'Качество' }).click();
  await page.waitForTimeout(300);
  const list = (await settingsList(page)).join('|');
  assert.ok(list.includes('Авто') && list.includes('360p') && list.includes('180p'), list);

  await page.locator('#player .art-setting-item', { hasText: '180p' }).click();
  await page.waitForFunction(() => document.querySelector('#player video').videoHeight === 180, null, { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('#player h2 + span')?.textContent === '180p', null, { timeout: 10000 });
  assert.deepEqual(errors, []);
  await close();
});

for (const [status, expected, canRetry] of [[502, 'не отвечает', true], [410, 'не открывается', false], [404, 'пока нет', false]]) {
  test(`stream lookup ${status}: a clear message, no raw error, a way out`, { skip }, async () => {
    const { page, close } = await open('/dexter/season-1/episode-3', { stream: { status } });
    const alert = page.locator('#player [role="alert"]');
    await alert.waitFor({ timeout: 15000 });
    const text = await alert.innerText();
    assert.ok(text.includes(expected), text);
    assert.ok(!/upstream|returned|\d{3}/i.test(text), 'the upstream error text stays out of the page');
    assert.equal((await alert.locator('button:has-text("Повторить")').count()) > 0, canRetry);
    await alert.locator('button:has-text("Открыть зеркало")').click();
    await page.locator('#player iframe[src*="mirror=1"]').waitFor({ timeout: 5000 });
    await close();
  });
}

test('a saved position beyond the end of the file is ignored instead of "finishing" the episode', { skip }, async () => {
  const context = await browser.newContext({ viewport: DESKTOP });
  await context.addInitScript(() => {
    localStorage.setItem('dexter_watch_history', JSON.stringify({
      dexter_s1_e5: { seriesSlug: 'dexter', season: 1, episode: 5, currentTime: 900, duration: 3000, percent: 30, isCompleted: false, updatedAt: Date.now() }
    }));
  });
  const page = await context.newPage();
  await mockMedia(page);
  await page.goto(site.base + '/dexter/season-1/episode-5', { waitUntil: 'domcontentloaded' });
  await page.locator('#player button[data-cover="resume"]').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('dexter_watch_history')).dexter_s1_e5);
  assert.equal(rec.isCompleted, false);
  assert.equal(await page.locator('#player .art-layer-next-episode').count(), 0);
  await context.close();
});

test('an unreleased episode shows its premiere date instead of a player', { skip }, async () => {
  const { page, close } = await open('/resurrection/season-2/episode-9');
  const card = page.locator('#player');
  await card.locator('text=Серия ещё не вышла').waitFor({ timeout: 10000 });
  assert.match(await card.innerText(), /25 декабря 2026/);
  assert.equal(await card.locator('video').count(), 0);
  await card.locator('button:has-text("Смотреть 1 серию")').click();
  await page.waitForURL('**/resurrection/season-2/episode-1');
  await close();
});

// ---- HDRezka is a third-party source: when it closes, the page must not leave the viewer on a dead frame

async function openRezka(path, rezka) {
  const context = await browser.newContext({ viewport: DESKTOP });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await mockMedia(page, { rezka });
  await page.goto(site.base + path, { waitUntil: 'domcontentloaded' });
  return { page, errors, context, close: () => context.close() };
}
const activeTab = (page) => page.locator('#player button.bg-blood', { hasText: /Сервер \d/ }).first();

test('HDRezka answers: its frame is shown and nothing is switched', { skip }, async () => {
  const { page, close } = await openRezka('/dexter/season-1/episode-3', 'up');
  await page.locator('#player iframe[src*="/api/player/hdrezka"]').waitFor({ timeout: 15000 });
  assert.match(await activeTab(page).innerText(), /HDRezka/);
  assert.equal(await page.locator('#player [role="status"]', { hasText: 'включили' }).count(), 0);
  await close();
});

for (const reason of ['challenge', 'unavailable']) {
  test(`HDRezka closed (${reason}): the page opens our player by itself and says why`, { skip }, async () => {
    const { page, errors, close } = await openRezka('/dexter/season-1/episode-3', reason);
    await page.locator('#player button[data-cover="play"]').waitFor({ timeout: 15000 });
    assert.match(await activeTab(page).innerText(), /Наш плеер/);
    assert.equal(await page.locator('#player iframe[src*="/api/player/hdrezka"]').count(), 0, 'no frame of the closed source');
    assert.match(await page.locator('#player').innerText(), /включили «Наш плеер»/);
    await page.locator('#player button[data-cover="play"]').click();
    await playing(page);
    assert.deepEqual(errors, []);
    await close();
  });
}

test('HDRezka closes after the check: the frame reports it and the page moves on', { skip }, async () => {
  const { page, close } = await openRezka('/dexter/season-1/episode-3', 'late');
  await page.locator('#player button[data-cover="play"]').waitFor({ timeout: 15000 });
  assert.match(await activeTab(page).innerText(), /Наш плеер/);
  await close();
});

test('a closed HDRezka is not asked again on the next episode, and a click on its tab tries it once more', { skip }, async () => {
  const { page, context, close } = await openRezka('/dexter/season-1/episode-3', 'challenge');
  await page.locator('#player button[data-cover="play"]').waitFor({ timeout: 15000 });
  let probes = 0;
  await page.route('**/api/player/hdrezka?probe=1**', (route) => { probes += 1; route.fallback(); });
  await page.locator('a', { hasText: 'Следующая серия' }).first().click();
  await page.waitForURL('**/episode-4');
  await page.waitForTimeout(800);
  assert.equal(probes, 0, 'no new request to a source that just refused');

  // the source is back: choosing its tab asks again and shows it
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await mockMedia(page, { rezka: 'up' });
  await page.locator('#player button', { hasText: 'HDRezka' }).first().click();
  await page.locator('#player iframe[src*="/api/player/hdrezka"]').waitFor({ timeout: 15000 });
  await context.close();
});

test('HDRezka that never answers: the page gives up and opens our player', { skip, timeout: 60000 }, async () => {
  const { page, close } = await openRezka('/dexter/season-1/episode-3', 'hang');
  await page.locator('#player button[data-cover="play"]').waitFor({ timeout: 40000 });
  assert.match(await activeTab(page).innerText(), /Наш плеер/);
  await close();
});

test('Resurrection starts on our player and never asks HDRezka first', { skip }, async () => {
  const { page, close } = await openRezka('/resurrection/season-1/episode-2', 'challenge');
  let probed = false;
  await page.route('**/api/player/hdrezka?probe=1**', (route) => { probed = true; route.fallback(); });
  await page.locator('#player button[data-cover="play"]').waitFor({ timeout: 15000 });
  assert.equal(probed, false);
  await close();
});

test('mirror (Server 2): the fullscreen button of its player works', { skip }, async () => {
  // The mirror page runs in a CSP sandbox, i.e. with an opaque origin. A bare allow="fullscreen" on the
  // frame only covers the frame's own address, so the browser answered "Disallowed by permissions policy".
  const { page, close } = await open('/dexter/season-1/episode-3');
  await mockMirrorUpstream(page);
  const answer = page.evaluate(() => new Promise((resolve) => window.addEventListener('message', (e) => { if (e.data?.fs) resolve(e.data); })));
  await page.locator('#player button', { hasText: 'Зеркало' }).first().click();
  const frame = page.frameLocator('#player iframe[src*="mirror=1"]');
  await frame.locator('#fs').click({ timeout: 20000 });
  assert.deepEqual(await answer, { fs: 'ok' });
  assert.equal(await page.evaluate(() => document.fullscreenElement?.tagName), 'IFRAME');
  await close();
});
