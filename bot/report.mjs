// Builds the daily / weekly statistics reports from the site's own data files.
// All dates are Kazakhstan time (UTC+5), same as the admin analytics page.
import { getPageViews, getKzDateString } from '../lib/analytics.js';
import { getUsers } from '../lib/db.js';
import { listReviews, SERIES_SLUGS } from '../lib/comments.js';

const KZ_OFFSET_MS = 5 * 3600 * 1000;
const DAY_MS = 86400 * 1000;

const SERIES_NAMES = {
  dexter: 'Декстер',
  'new-blood': 'Новая кровь',
  'original-sin': 'Первородный грех',
  resurrection: 'Воскрешение'
};

const URL_TO_SLUG = {
  'dexter-original': 'dexter',
  dexter: 'dexter',
  'new-blood': 'new-blood',
  'original-sin': 'original-sin',
  resurrection: 'resurrection'
};

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// "2026-11-06" -> Date at 00:00 KZ of that day (as a UTC instant)
function kzDayStart(dayStr) {
  return new Date(`${dayStr}T00:00:00.000Z`).getTime() - KZ_OFFSET_MS;
}

export function kzToday(now = Date.now()) {
  return getKzDateString(new Date(now));
}

export function shiftDay(dayStr, delta) {
  return getKzDateString(new Date(kzDayStart(dayStr) + delta * DAY_MS + 12 * 3600 * 1000));
}

function kzHour(iso) {
  return new Date(new Date(iso).getTime() + KZ_OFFSET_MS).getUTCHours();
}

function kzMinuteOfDay(ms) {
  const d = new Date(ms + KZ_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function humanDay(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${d} ${MONTHS[m - 1]} (${WEEKDAYS[wd]})`;
}

function shortDay(dayStr) {
  const [, m, d] = dayStr.split('-');
  return `${d}.${m}`;
}

function deviceOf(ua = '') {
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/android/i.test(ua)) return 'Android';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac';
  if (/windows/i.test(ua)) return 'Windows';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Другое';
}

function isBot(ua = '') {
  return /bot|crawl|spider|slurp|preview|headless|curl|wget|python|axios|node-fetch/i.test(ua);
}

function seriesOfEvent(e) {
  if (e.type === 'play' && e.mediaId && SERIES_NAMES[e.mediaId]) return e.mediaId;
  const pathMatch = /^\/(new-blood|original-sin|resurrection)(?:[/?#]|$)/.exec(e.url || '');
  if (pathMatch) return pathMatch[1];
  const m = /[?&]series=([\w-]+)/.exec(e.url || '');
  if (m && URL_TO_SLUG[m[1]]) return URL_TO_SLUG[m[1]];
  return 'dexter';
}

function loadEvents() {
  return getPageViews().filter((e) => e && e.visitedAt && !isBot(e.userAgent));
}

// Aggregate one KZ day. `untilMinute` limits to events before that time of day
// (used to compare "today so far" with "yesterday by the same time").
function aggregateDay(events, dayStr, untilMinute = null) {
  const start = kzDayStart(dayStr);
  const end = start + DAY_MS;
  const list = events.filter((e) => {
    const t = new Date(e.visitedAt).getTime();
    if (t < start || t >= end) return false;
    if (untilMinute !== null && kzMinuteOfDay(t) > untilMinute) return false;
    return true;
  });

  const views = list.filter((e) => (e.type || 'view') === 'view');
  const plays = list.filter((e) => e.type === 'play');
  const viewIps = new Set(views.map((e) => e.ip));
  const playIps = new Set(plays.map((e) => e.ip));
  const watchers = playIps.size;

  const devices = {};
  const seenDeviceIp = new Set();
  for (const e of views) {
    if (seenDeviceIp.has(e.ip)) continue;
    seenDeviceIp.add(e.ip);
    const d = deviceOf(e.userAgent);
    devices[d] = (devices[d] || 0) + 1;
  }

  const bySeries = {};
  for (const e of plays) {
    const s = seriesOfEvent(e);
    bySeries[s] = (bySeries[s] || 0) + 1;
  }

  const episodes = {};
  for (const e of plays) {
    const s = seriesOfEvent(e);
    const key = `${s}|${e.season || 1}|${e.episode || 1}`;
    episodes[key] = (episodes[key] || 0) + 1;
  }
  const topEpisodes = Object.entries(episodes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, count]) => {
      const [s, season, ep] = key.split('|');
      return { series: s, season: Number(season), episode: Number(ep), count };
    });

  const hours = new Array(24).fill(0);
  for (const e of views) hours[kzHour(e.visitedAt)]++;
  let peakHour = -1;
  hours.forEach((n, h) => { if (n > 0 && (peakHour < 0 || n > hours[peakHour])) peakHour = h; });

  return {
    day: dayStr,
    views: views.length,
    uniques: viewIps.size,
    plays: plays.length,
    watchers,
    conversion: viewIps.size ? Math.round((Math.min(watchers, viewIps.size) / viewIps.size) * 100) : 0,
    devices,
    bySeries,
    topEpisodes,
    peakHour,
    peakCount: peakHour >= 0 ? hours[peakHour] : 0
  };
}

function accountsOn(dayStr) {
  const users = getUsers();
  const start = kzDayStart(dayStr);
  const end = start + DAY_MS;
  const created = users.filter((u) => {
    const t = new Date(u.createdAt).getTime();
    return t >= start && t < end;
  });
  return { created: created.length, total: users.length };
}

function reviewsOn(dayStr) {
  const start = kzDayStart(dayStr);
  const end = start + DAY_MS;
  let count = 0;
  const items = [];
  for (const slug of SERIES_SLUGS) {
    for (const r of listReviews(slug).reviews) {
      const t = new Date(r.createdAt).getTime();
      if (t >= start && t < end) {
        count++;
        items.push({ ...r, series: slug });
      }
    }
  }
  return { count, items: items.slice(0, 3) };
}

function delta(cur, prev) {
  if (!prev && !cur) return '';
  if (!prev) return ' <i>(новое)</i>';
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return ' <i>(без изменений)</i>';
  return pct > 0 ? ` <i>(▲ ${pct}%)</i>` : ` <i>(▼ ${Math.abs(pct)}%)</i>`;
}

const BARS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
function sparkline(values) {
  const max = Math.max(...values, 1);
  return values.map((v) => (v === 0 ? '▁' : BARS[Math.min(7, Math.round((v / max) * 7))])).join('');
}

function devicesLine(devices) {
  const order = ['iOS', 'Android', 'Windows', 'Mac', 'Linux', 'Другое'];
  const parts = order.filter((d) => devices[d]).map((d) => `${d} ${devices[d]}`);
  return parts.length ? parts.join(' · ') : '—';
}

function seriesLine(bySeries) {
  const parts = Object.entries(bySeries)
    .sort((a, b) => b[1] - a[1])
    .map(([s, n]) => `${SERIES_NAMES[s] || s} ${n}`);
  return parts.length ? parts.join(' · ') : '—';
}

function topEpisodesBlock(top) {
  if (!top.length) return '';
  const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
  return '\n🔥 <b>Топ серий</b>\n' + top
    .map((t, i) => `${medals[i]} ${escapeHtml(SERIES_NAMES[t.series] || t.series)} ${t.season}×${String(t.episode).padStart(2, '0')} — ${t.count}`)
    .join('\n') + '\n';
}

function weekSpark(events, endDay) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(shiftDay(endDay, -i));
  const agg = days.map((d) => aggregateDay(events, d));
  return {
    line: sparkline(agg.map((a) => a.views)),
    from: shortDay(days[0]),
    to: shortDay(days[6]),
    total: agg.reduce((s, a) => s + a.views, 0)
  };
}

function bodyFor(cur, prev, prevLabel) {
  const peak = cur.peakHour >= 0
    ? `${String(cur.peakHour).padStart(2, '0')}:00–${String((cur.peakHour + 1) % 24).padStart(2, '0')}:00 (${cur.peakCount})`
    : '—';
  return [
    `👀 Заходы: <b>${cur.views}</b>${delta(cur.views, prev.views)}`,
    `👤 Уникальные: <b>${cur.uniques}</b>${delta(cur.uniques, prev.uniques)}`,
    `▶️ Запуски серий: <b>${cur.plays}</b>${delta(cur.plays, prev.plays)}`,
    `🎯 Начали смотреть: <b>${cur.conversion}%</b> посетителей`,
    `<i>Сравнение — ${prevLabel}</i>`,
    '',
    `📺 Запуски по сериалам: ${seriesLine(cur.bySeries)}`,
    `📱 Устройства: ${devicesLine(cur.devices)}`,
    `🕘 Пик посещений: ${peak}`
  ].join('\n');
}

export function buildDailyReport(dayStr) {
  const events = loadEvents();
  const prevDay = shiftDay(dayStr, -1);
  const cur = aggregateDay(events, dayStr);
  const prev = aggregateDay(events, prevDay);
  const acc = accountsOn(dayStr);
  const rev = reviewsOn(dayStr);
  const spark = weekSpark(events, dayStr);

  let text = `📊 <b>DexterVerse — итоги за ${humanDay(dayStr)}</b>\n\n`;
  text += bodyFor(cur, prev, `с ${humanDay(prevDay)}`) + '\n';
  text += topEpisodesBlock(cur.topEpisodes);
  text += `\n👥 Новые аккаунты: <b>${acc.created}</b> (всего ${acc.total})`;
  text += `\n💬 Новые отзывы: <b>${rev.count}</b>`;
  for (const r of rev.items) {
    const snippet = r.text.length > 90 ? r.text.slice(0, 90) + '…' : r.text;
    text += `\n   ⭐ ${r.rating} · ${escapeHtml(r.author)} (${escapeHtml(SERIES_NAMES[r.series])}): «${escapeHtml(snippet)}»`;
  }
  text += `\n\n📈 Заходы за 7 дней: <code>${spark.line}</code>\n<i>${spark.from} → ${spark.to}, всего ${spark.total}</i>`;
  return text;
}

export function buildTodayReport(now = Date.now()) {
  const events = loadEvents();
  const today = kzToday(now);
  const minute = kzMinuteOfDay(now);
  const cur = aggregateDay(events, today);
  const prev = aggregateDay(events, shiftDay(today, -1), minute);
  const acc = accountsOn(today);
  const rev = reviewsOn(today);
  const hh = String(Math.floor(minute / 60)).padStart(2, '0');
  const mm = String(minute % 60).padStart(2, '0');

  let text = `🟢 <b>Сегодня, ${humanDay(today)}</b> — на ${hh}:${mm}\n\n`;
  text += bodyFor(cur, prev, `со вчера к ${hh}:${mm}`) + '\n';
  text += topEpisodesBlock(cur.topEpisodes);
  text += `\n👥 Новые аккаунты: <b>${acc.created}</b> · 💬 Отзывы: <b>${rev.count}</b>`;
  return text;
}

export function buildWeekReport(now = Date.now()) {
  const events = loadEvents();
  const today = kzToday(now);
  const rows = [];
  let tv = 0, tu = 0, tp = 0;
  for (let i = 6; i >= 0; i--) {
    const d = shiftDay(today, -i);
    const a = aggregateDay(events, d);
    tv += a.views; tu += a.uniques; tp += a.plays;
    const label = i === 0 ? 'сегод' : shortDay(d);
    rows.push(`${label.padEnd(6)}${String(a.views).padStart(6)}${String(a.uniques).padStart(6)}${String(a.plays).padStart(6)}`);
  }
  const prevWeek = [];
  for (let i = 13; i >= 7; i--) prevWeek.push(aggregateDay(events, shiftDay(today, -i)));
  const pv = prevWeek.reduce((s, a) => s + a.views, 0);
  const pp = prevWeek.reduce((s, a) => s + a.plays, 0);

  const head = `${'день'.padEnd(6)}${'заход'.padStart(6)}${'уник'.padStart(6)}${'play'.padStart(6)}`;
  let text = `📅 <b>Последние 7 дней</b>\n\n<pre>${head}\n${rows.join('\n')}\n${'—'.repeat(24)}\n${'итого'.padEnd(6)}${String(tv).padStart(6)}${String(tu).padStart(6)}${String(tp).padStart(6)}</pre>\n`;
  text += `\nЗаходы к прошлой неделе:${delta(tv, pv) || ' —'}`;
  text += `\nЗапуски к прошлой неделе:${delta(tp, pp) || ' —'}`;
  text += `\n<i>«уник» за неделю суммируется по дням</i>`;
  return text;
}
