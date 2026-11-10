// What a visitor does on the site, in a real browser at phone and desktop sizes.
// Needs `npm run build` and Playwright.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { loadPlaywright, startSite, mockMedia, watchErrors, DESKTOP, PHONE } from './helpers.mjs';

const pw = await loadPlaywright();
const skip = pw ? false : 'Playwright is not installed';
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let site;
let browser;

before(async () => {
  if (skip) return;
  site = await startSite(3198);
  browser = await pw.chromium.launch();
});
after(async () => {
  await browser?.close();
  await site?.stop();
});

async function open(path, { viewport = DESKTOP, storage } = {}) {
  const context = await browser.newContext({ viewport, hasTouch: viewport === PHONE, isMobile: viewport === PHONE });
  if (storage) {
    await context.addInitScript((data) => {
      if (sessionStorage.getItem('seeded')) return; // once: later reloads must keep what the page wrote
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v));
    }, storage);
  }
  const page = await context.newPage();
  const errors = watchErrors(page);
  await mockMedia(page);
  await page.goto(site.base + path, { waitUntil: 'networkidle' });
  return { page, context, errors, close: () => context.close() };
}

const record = (slug, season, episode, percent) => ({
  // 30 s like the test video, so a resumed position is inside the file
  seriesSlug: slug, season, episode, currentTime: Math.round(percent * 0.3), duration: 30, percent, isCompleted: percent >= 88, updatedAt: Date.now() - episode * 1000
});
const cards = (page) => page.locator('.dx-grid-in > article');
const chip = (page, text) => page.locator('.dx-chip', { hasText: text });
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function axe(page) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
    return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  });
}

for (const [name, viewport] of [['phone', PHONE], ['desktop', DESKTOP]]) {
  test(`home on a ${name}: renders, nothing overflows sideways, no errors, passes axe`, { skip }, async () => {
    const { page, errors, close } = await open('/', { viewport, storage: { dexter_watch_history: { dexter_s1_e2: record('dexter', 1, 2, 40) } } });
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('h1').innerText(), 'Декстер');
    assert.equal(await cards(page).count(), 12);
    // walk the page so lazy sections appear
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 700) { await page.evaluate((top) => window.scrollTo(0, top), y); await page.waitForTimeout(80); }
    assert.equal(await overflow(page), 0);
    assert.deepEqual(await axe(page), []);
    assert.deepEqual(errors, []);
    await close();
  });
}

test('favourites: heart on a card, counter, filter, survives a reload', { skip }, async () => {
  const { page, close } = await open('/');
  await cards(page).nth(3).hover();
  await cards(page).nth(3).locator('button[aria-label^="Добавить в избранное"]').click();
  await chip(page, 'Избранное · 1').waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await chip(page, 'Избранное · 1').click();
  assert.equal(await cards(page).count(), 1);
  assert.match(await cards(page).first().locator('h3').innerText(), /^4\. /);
  await cards(page).first().locator('button[aria-label^="Убрать из избранного"]').click();
  await page.locator('text=Пока пусто').waitFor();
  await close();
});

test('watched by hand: tick on a card, "not watched" filter, season counter', { skip }, async () => {
  const { page, close } = await open('/');
  await cards(page).nth(0).hover();
  await cards(page).nth(0).locator('button[aria-label^="Отметить просмотренной"]').click();
  await page.locator('#episodes-title + p', { hasText: 'просмотрено 1' }).waitFor();
  await chip(page, 'Не просмотрено').click();
  assert.equal(await cards(page).count(), 11);
  await chip(page, 'Все серии').click();
  await cards(page).nth(0).locator('button[aria-label^="Снять отметку"]').click();
  await chip(page, 'Не просмотрено').click();
  assert.equal(await cards(page).count(), 12);
  await close();
});

test('"best by IMDb" lists twelve episodes of the series, highest first', { skip }, async () => {
  const { page, close } = await open('/');
  await chip(page, 'Лучшие по IMDb').click();
  assert.equal(await cards(page).count(), 12);
  const ratings = (await page.locator('.dx-grid-in [title="Рейтинг серии на IMDb"]').allInnerTexts()).map((t) => Number(t.match(/[\d.]+$/)[0]));
  assert.equal(ratings.length, 12);
  assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a));
  // a season tab leaves the cross-season view
  await page.locator('nav[aria-label="Сезоны"] a', { hasText: 'Сезон 3' }).click();
  await page.locator('text=3 сезон · 12 серий').waitFor();
  await close();
});

test('search: "/" focuses it, "3x05" finds the episode and plays it in place, Escape clears', { skip }, async () => {
  const { page, close } = await open('/');
  await page.keyboard.press('/');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'episode-search');
  await page.keyboard.type('3x05');
  const hit = page.locator('[role="search"] ~ div ul a').first();
  await hit.waitFor();
  assert.match(await hit.innerText(), /3×05/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#episode-search').inputValue(), '');

  await page.locator('header button[aria-label="Поиск серии"]').click();
  await page.keyboard.type('новая кровь не найдётся такое');
  await page.locator('text=Ничего не нашлось').waitFor();
  await page.locator('#episode-search').fill('3x05');
  await hit.click();
  await page.waitForURL('**/dexter/season-3/episode-5');
  assert.match(await page.title(), /3 сезон 5 серия/);
  await close();
});

test('continue watching: the row and the hero button open the episode; an item can be removed', { skip }, async () => {
  const storage = {
    dexter_watch_history: { dexter_s2_e3: record('dexter', 2, 3, 40), 'new-blood_s1_e4': record('new-blood', 1, 4, 20) },
    dexter_last_watched: record('dexter', 2, 3, 40)
  };
  const { page, close } = await open('/', { storage });
  const row = page.locator('section[aria-labelledby="continue-title"]');
  assert.equal(await row.locator('li').count(), 2);
  await page.locator('button:has-text("Продолжить · 2×03")').click();
  await page.waitForURL('**/dexter/season-2/episode-3');

  // another series: the address and the page follow that series (this used to save under the old one)
  await row.locator('a', { hasText: 'Новая кровь' }).click();
  await page.waitForURL('**/new-blood/season-1/episode-4');
  assert.equal(await page.locator('h1, p.font-display').first().innerText(), 'Декстер: Новая кровь');

  await row.locator('li').first().hover();
  await row.locator('button[aria-label^="Убрать из списка"]').first().click();
  await page.waitForFunction(() => document.querySelectorAll('section[aria-labelledby="continue-title"] li').length === 1);
  await close();
});

test('next-episode card under the player moves on, across seasons', { skip }, async () => {
  const { page, close } = await open('/dexter/season-1/episode-12');
  const next = page.locator('a', { hasText: 'Следующая серия · 2×01' });
  await next.click();
  await page.waitForURL('**/dexter/season-2/episode-1');
  await close();
});

test('series switch from the header updates the page, its title and its address', { skip }, async () => {
  const { page, close } = await open('/');
  await page.locator('header nav[aria-label="Сериалы"] a:visible', { hasText: 'Первородный грех' }).click();
  await page.waitForURL(/\/original-sin/);
  assert.equal(await page.locator('h1').innerText(), 'Декстер: Первородный грех');
  assert.match(await page.title(), /Первородный грех/);
  assert.equal(await cards(page).count(), 10);
  await close();
});

test('dialogs: focus goes in, Tab stays in, Escape closes and focus returns', { skip }, async () => {
  const { page, close } = await open('/');
  const opener = page.locator('header button[aria-label="Кодекс Гарри"]');
  await opener.click();
  const dialog = page.locator('[role="dialog"]');
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('aria-modal'), 'true');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.querySelector('[role="dialog"]').contains(document.activeElement)), 'focus stays inside');
  }
  assert.deepEqual(await axe(page), []);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Кодекс Гарри');
  await close();
});

test('account: errors are shown, sign-in works, favourites reach the server and come back on another device', { skip }, async () => {
  const user = site.db.createUser({ email: 'viewer@example.com', password: 'correct horse', name: 'Viewer' });
  site.db.toggleUserVerifiedByAdmin(user.id);

  const { page, context, close } = await open('/');
  await page.locator('header button:has-text("Войти")').click();
  const dialog = page.locator('[role="dialog"]');
  assert.deepEqual(await axe(page), []);
  await dialog.locator('#auth-email').fill('viewer@example.com');
  await dialog.locator('#auth-password').fill('wrong password');
  await dialog.locator('button[type="submit"]').click();
  await dialog.locator('[role="alert"]', { hasText: 'Неверный email или пароль' }).waitFor();

  await dialog.locator('#auth-password').fill('correct horse');
  await dialog.locator('button[type="submit"]').click();
  await dialog.waitFor({ state: 'detached' });
  await page.locator('header button[aria-label="Аккаунт: Viewer"]').waitFor();

  await cards(page).nth(1).hover();
  await cards(page).nth(1).locator('button[aria-label^="Добавить в избранное"]').click();
  await page.waitForResponse((r) => r.url().endsWith('/api/favorites') && r.request().postData().includes('dexter_s1_e2'), { timeout: 10000 });
  assert.equal(site.db.getUserFavorites(user.id).dexter_s1_e2.on, true);

  // "another device": same account, empty browser storage
  const cookies = await context.cookies();
  const second = await browser.newContext({ viewport: DESKTOP });
  await second.addCookies(cookies);
  const other = await second.newPage();
  await mockMedia(other);
  await other.goto(site.base + '/', { waitUntil: 'networkidle' });
  await chip(other, 'Избранное · 1').waitFor({ timeout: 10000 });
  await second.close();

  // signing out forgets the account's data in this browser
  await page.locator('header button[aria-label="Аккаунт: Viewer"]').click();
  await page.locator('[role="menu"] button', { hasText: 'Выйти' }).click();
  await page.locator('header button:has-text("Войти")').waitFor();
  await page.waitForFunction(() => !localStorage.getItem('dexter_favorites'));
  await close();
});

test('registration form reports what the server refuses', { skip }, async () => {
  const { page, close } = await open('/');
  await page.locator('header button:has-text("Войти")').click();
  const dialog = page.locator('[role="dialog"]');
  await dialog.locator('button', { hasText: 'Регистрация' }).click();
  await dialog.locator('#auth-name').fill('Тест');
  await dialog.locator('#auth-email').fill('viewer2@example.com');
  await dialog.locator('#auth-password').fill('123456');
  await dialog.locator('button[type="submit"]').click();
  await dialog.locator('text=Подтверждение почты').waitFor();
  assert.ok(site.db.findUserByEmail('viewer2@example.com'));
  await close();
});

test('profile lists what is in progress and what is favourite; info pages and 404 pass axe', { skip }, async () => {
  const storage = {
    dexter_watch_history: { dexter_s1_e1: record('dexter', 1, 1, 100), dexter_s1_e2: record('dexter', 1, 2, 30) },
    dexter_favorites: { 'new-blood_s1_e10': { on: true, at: Date.now() }, 'series:resurrection': { on: true, at: Date.now() } }
  };
  const { page, errors, close } = await open('/profile', { storage, viewport: PHONE });
  await page.locator('section[aria-labelledby="profile-continue"] li', { hasText: '1×02' }).waitFor();
  await page.locator('section[aria-labelledby="profile-favorites"] li', { hasText: 'Новая кровь · 1×10' }).waitFor();
  await page.locator('section[aria-labelledby="profile-bookmarks"] a', { hasText: 'Воскрешение' }).waitFor();
  assert.match(await page.locator('section[aria-labelledby="profile-watched"] li').first().innerText(), /1 из 96/);
  assert.equal(await overflow(page), 0);
  assert.deepEqual(await axe(page), []);

  for (const path of ['/about', '/dmca', '/no-such-page']) {
    await page.goto(site.base + path, { waitUntil: 'networkidle' });
    assert.deepEqual(await axe(page), [], path);
  }
  assert.deepEqual(errors, []);
  await close();
});

test('an airing season: unreleased cards are locked, show dates, and cannot be opened', { skip }, async () => {
  const { page, close } = await open('/resurrection/season-2/episode-1', { viewport: PHONE });
  assert.equal(await cards(page).count(), 10);
  const locked = cards(page).nth(5);
  assert.match(await locked.innerText(), /Премьера: 4 декабря 2026/);
  assert.equal(await locked.locator('a').getAttribute('aria-disabled'), 'true');
  assert.equal(await locked.locator('button').count(), 0, 'nothing to favourite or tick yet');
  await locked.locator('a').click({ force: true });
  assert.match(page.url(), /season-2\/episode-1$/);
  assert.deepEqual(await axe(page), []);
  await close();
});

test('episode page: player first, breadcrumbs, one h1, actions; nothing to rate before release', { skip }, async () => {
  const { page, errors, close } = await open('/dexter/season-1/episode-3');
  assert.equal(await page.locator('h1').count(), 1);
  assert.match(await page.locator('h1').innerText(), /Декстер — 1 сезон, 3 серия «Черри со льдом»/);
  assert.deepEqual(
    (await page.locator('nav[aria-label="Навигационная цепочка"] li').allInnerTexts()).map((t) => t.trim()),
    ['DexterVerse', 'Декстер', '1 сезон', '3 серия']
  );
  // The video is on the first screen, above the title
  const player = await page.locator('#player').boundingBox();
  const title = await page.locator('h1').boundingBox();
  assert.ok(player.y < 200, `player starts at ${player.y}`);
  assert.ok(title.y > player.y, 'title sits under the player');

  await page.locator('section[aria-labelledby="episode-title"] button', { hasText: 'В избранное' }).click();
  await page.locator('section[aria-labelledby="episode-title"] button[aria-pressed="true"]', { hasText: 'В избранном' }).waitFor();
  await page.locator('section[aria-labelledby="episode-title"] button', { hasText: 'Отметить просмотренной' }).click();
  await page.locator('section[aria-labelledby="episode-title"] button[aria-pressed="true"]', { hasText: 'Просмотрено' }).waitFor();
  assert.deepEqual(await axe(page), []);
  assert.deepEqual(errors, []);

  await page.goto(site.base + '/resurrection/season-2/episode-5', { waitUntil: 'networkidle' });
  const head = page.locator('section[aria-labelledby="episode-title"]');
  assert.match(await head.innerText(), /Премьера: 27 ноября 2026/);
  assert.ok(!/IMDb/.test(await head.innerText()), 'no rating for an episode nobody has seen');
  assert.equal(await head.locator('button', { hasText: 'В избранное' }).count(), 0);
  await close();
});
