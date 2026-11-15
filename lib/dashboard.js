// Admin analytics dashboard: one pass over the stored events -> everything the
// page shows for a period, plus the same numbers for the previous period.
// All calendar math is Kazakhstan time (UTC+5).
import { getPageViews, getKzDateString } from './analytics.js';

const KZ = 5 * 3600 * 1000;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const ONLINE_WINDOW = 5 * 60 * 1000;

export const RANGES = ['today', 'yesterday', '7d', '30d'];

const SERIES_NAMES = {
  dexter: 'Декстер',
  'new-blood': 'Новая кровь',
  'original-sin': 'Первородный грех',
  resurrection: 'Воскрешение'
};
const URL_SERIES = { 'dexter-original': 'dexter', dexter: 'dexter', 'new-blood': 'new-blood', 'original-sin': 'original-sin', resurrection: 'resurrection' };

const SERVER_NAMES = { dexter_clean: 'Сервер 1 (свой плеер)', dexter_mirror: 'Сервер 2 (зеркало)', hdrezka: 'Сервер 3 (HDRezka)', kodik: 'Сервер 3 (HDRezka)' };
const VOICE_NAMES = { tvshows: 'TVShows', hdrezka: 'HDRezka Studio', lostfilm: 'LostFilm', novafilm: 'NovaFilm', multi: 'Многоголосый', fox: 'Fox Crime', original: 'Оригинал' };

const COUNTRY_NAMES = {
  KZ: 'Казахстан', RU: 'Россия', UZ: 'Узбекистан', KG: 'Кыргызстан', BY: 'Беларусь', UA: 'Украина', TJ: 'Таджикистан',
  AZ: 'Азербайджан', AM: 'Армения', GE: 'Грузия', MD: 'Молдова', TM: 'Туркменистан', TR: 'Турция', DE: 'Германия',
  US: 'США', GB: 'Великобритания', NL: 'Нидерланды', PL: 'Польша', FR: 'Франция', IL: 'Израиль', AE: 'ОАЭ',
  LV: 'Латвия', LT: 'Литва', EE: 'Эстония', FI: 'Финляндия', CZ: 'Чехия', IT: 'Италия', ES: 'Испания', CN: 'Китай', KR: 'Корея'
};

// ---------- classification ----------
const BOT_RE = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|facebookexternalhit|vkshare|whatsapp|telegrambot|discordbot|yandex(?:metrika|images)|monitor|uptime/i;
const PROBE_RE = /wp-|\.php|\.env|xmlrpc|cgi-bin|\.git|myadmin|\/setup|\/install/i;

export function isBot(ua = '') {
  return !ua || BOT_RE.test(ua);
}

function parseUA(ua = '') {
  let os = 'Другое';
  if (/iphone|ipod/i.test(ua)) os = 'iOS';
  else if (/ipad/i.test(ua)) os = 'iPadOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Другой';
  if (/YaBrowser/i.test(ua)) browser = 'Яндекс Браузер';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Telegram/i.test(ua)) browser = 'Telegram';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  let device = 'Компьютер';
  if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) device = 'Планшет';
  else if (/iphone|ipod|android|mobile/i.test(ua)) device = 'Телефон';

  return { os, browser, device };
}

function sourceOf(e) {
  if (e.utm) return `utm: ${e.utm}`;
  const d = (e.ref || '').toLowerCase();
  if (!d) return null;
  if (/(^|\.)google\./.test(d)) return 'Google';
  if (/(^|\.)(yandex\.|ya\.ru)/.test(d)) return 'Яндекс';
  if (/(^|\.)bing\.com/.test(d)) return 'Bing';
  if (/duckduckgo/.test(d)) return 'DuckDuckGo';
  if (/(^|\.)(t\.me|telegram\.(org|me))/.test(d)) return 'Telegram';
  if (/(^|\.)(vk\.com|vk\.ru)/.test(d)) return 'VK';
  if (/youtube\.com|youtu\.be/.test(d)) return 'YouTube';
  if (/tiktok/.test(d)) return 'TikTok';
  if (/instagram/.test(d)) return 'Instagram';
  if (/facebook|fb\.com/.test(d)) return 'Facebook';
  if (/(^|\.)(x\.com|twitter\.com|t\.co)$/.test(d)) return 'X (Twitter)';
  if (/mail\.ru/.test(d)) return 'Mail.ru';
  return d;
}

function seriesOf(e) {
  if (e.type === 'play' && SERIES_NAMES[e.mediaId]) return e.mediaId;
  const url = e.url || '';
  const p = /^\/(new-blood|original-sin|resurrection)(?:[/?#]|$)/.exec(url);
  if (p) return p[1];
  const q = /[?&]series=([\w-]+)/.exec(url);
  if (q && URL_SERIES[q[1]]) return URL_SERIES[q[1]];
  const path = url.split(/[?#]/)[0];
  return path === '/' || path === '' ? 'dexter' : null; // info pages are not a series
}

const PAGE_NAMES = { '/about': 'О проекте', '/contacts': 'Контакты', '/privacy': 'Конфиденциальность', '/terms': 'Условия', '/dmca': 'Правообладателям' };
function pageName(e) {
  const s = seriesOf(e);
  if (s) return SERIES_NAMES[s];
  const path = (e.url || '').split(/[?#]/)[0];
  return PAGE_NAMES[path] || path || 'Страница';
}

const keyOf = (e) => (e.vid ? `v:${e.vid}` : `ip:${e.ip}`);

// ---------- periods ----------
function kzDayStart(dayStr) {
  return new Date(`${dayStr}T00:00:00.000Z`).getTime() - KZ;
}

function shortDay(ms) {
  const d = new Date(ms + KZ);
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function periodFor(range, now) {
  const todayStart = kzDayStart(getKzDateString(new Date(now)));
  if (range === 'yesterday') {
    const start = todayStart - DAY;
    return { start, end: todayStart, prevStart: start - DAY, prevEnd: start, bucket: HOUR, buckets: 24, label: 'Вчера' };
  }
  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const start = todayStart - (days - 1) * DAY;
    return { start, end: now, prevStart: start - days * DAY, prevEnd: now - days * DAY, bucket: DAY, buckets: days, label: `${days} дней` };
  }
  // today: compare with yesterday up to the same time of day
  return { start: todayStart, end: now, prevStart: todayStart - DAY, prevEnd: now - DAY, bucket: HOUR, buckets: 24, label: 'Сегодня' };
}

// ---------- aggregation helpers ----------
function emptyTotals() {
  return { views: 0, plays: 0, visitors: new Set(), watchers: new Set() };
}

function addTo(t, e, key) {
  if (e.type === 'play') {
    t.plays++;
    t.watchers.add(key);
  } else {
    t.views++;
  }
  t.visitors.add(key);
}

function rank(map, limit = 8) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name, value]) => ({ name, value }));
}

function bump(map, name, by = 1) {
  map.set(name, (map.get(name) || 0) + by);
}

function finalize(t, firstSeen, start) {
  const visitors = t.visitors.size;
  let newVisitors = 0;
  for (const k of t.visitors) if ((firstSeen.get(k) ?? Infinity) >= start) newVisitors++;
  return {
    visitors,
    views: t.views,
    plays: t.plays,
    watchers: t.watchers.size,
    conversion: visitors ? Math.round((t.watchers.size / visitors) * 1000) / 10 : 0,
    pagesPerVisitor: visitors ? Math.round((t.views / visitors) * 10) / 10 : 0,
    newVisitors,
    returningVisitors: visitors - newVisitors
  };
}

// ---------- main ----------
export function getDashboard(range = 'today', now = Date.now()) {
  if (!RANGES.includes(range)) range = 'today';
  const p = periodFor(range, now);

  const all = getPageViews()
    .filter((e) => e && e.visitedAt && !isBot(e.userAgent) && !PROBE_RE.test(e.url || ''))
    .map((e) => ({ ...e, t: new Date(e.visitedAt).getTime() }))
    .filter((e) => Number.isFinite(e.t))
    .sort((a, b) => a.t - b.t);

  // first time every visitor was ever seen (for new vs returning)
  const firstSeen = new Map();
  for (const e of all) {
    const k = keyOf(e);
    if (!firstSeen.has(k)) firstSeen.set(k, e.t);
  }

  const cur = emptyTotals();
  const prev = emptyTotals();

  const buckets = Array.from({ length: p.buckets }, (_, i) => ({ views: 0, plays: 0, visitors: new Set() }));
  const bySeries = new Map();
  const episodes = new Map();
  const servers = new Map();
  const voices = new Map();
  const hours = new Array(24).fill(0);
  const visitorAttr = new Map(); // key -> { ua, country, source }

  for (const e of all) {
    const k = keyOf(e);
    if (e.t >= p.prevStart && e.t < p.prevEnd) addTo(prev, e, k);
    if (e.t < p.start || e.t >= p.end) continue;

    addTo(cur, e, k);

    const bi = Math.floor((e.t - p.start) / p.bucket);
    if (bi >= 0 && bi < p.buckets) {
      const b = buckets[bi];
      if (e.type === 'play') b.plays++;
      else b.views++;
      b.visitors.add(k);
    }

    const s = seriesOf(e) || 'dexter';
    if (seriesOf(e)) {
      const ser = bySeries.get(s) || { views: 0, plays: 0 };
      if (e.type === 'play') ser.plays++;
      else ser.views++;
      bySeries.set(s, ser);
    }

    if (e.type === 'play') {
      bump(episodes, `${s}|${e.season || 1}|${e.episode || 1}`);
      bump(servers, SERVER_NAMES[e.server] || e.server || 'Неизвестно');
      if (e.voice) bump(voices, VOICE_NAMES[e.voice] || e.voice);
    } else {
      hours[new Date(e.t + KZ).getUTCHours()]++;
    }

    const attr = visitorAttr.get(k) || {};
    if (!attr.ua && e.userAgent) attr.ua = e.userAgent;
    if (!attr.country && e.country) attr.country = e.country;
    if (attr.source === undefined) {
      const src = sourceOf(e);
      if (src) attr.source = src;
    }
    visitorAttr.set(k, attr);
  }

  // per-visitor breakdowns (a visitor counts once)
  const devices = new Map();
  const oses = new Map();
  const browsers = new Map();
  const countries = new Map();
  const sources = new Map();
  for (const attr of visitorAttr.values()) {
    const ua = parseUA(attr.ua);
    bump(devices, ua.device);
    bump(oses, ua.os);
    bump(browsers, ua.browser);
    bump(countries, attr.country || '??');
    bump(sources, attr.source || 'Прямые заходы');
  }

  // chart labels
  const labels = buckets.map((_, i) => {
    const ms = p.start + i * p.bucket;
    if (p.bucket === HOUR) return `${String(i).padStart(2, '0')}:00`;
    return getKzDateString(new Date(ms)) === getKzDateString(new Date(now)) ? 'Сегодня' : shortDay(ms);
  });
  const nowIndex = now >= p.start && now < p.start + p.buckets * p.bucket ? Math.floor((now - p.start) / p.bucket) : -1;
  const chart = {
    labels,
    views: buckets.map((b, i) => (nowIndex >= 0 && i > nowIndex ? null : b.views)),
    plays: buckets.map((b, i) => (nowIndex >= 0 && i > nowIndex ? null : b.plays)),
    visitors: buckets.map((b, i) => (nowIndex >= 0 && i > nowIndex ? null : b.visitors.size)),
    partialIndex: nowIndex,
    unit: p.bucket === HOUR ? 'hour' : 'day'
  };

  // online right now
  const onlineKeys = new Set();
  const onlinePages = new Map();
  for (let i = all.length - 1; i >= 0 && all[i].t >= now - ONLINE_WINDOW; i--) {
    const e = all[i];
    const k = keyOf(e);
    if (onlineKeys.has(k)) continue;
    onlineKeys.add(k);
    bump(onlinePages, pageName(e));
  }

  // live feed (newest first, rapid duplicates collapsed)
  const seen = new Set();
  const feed = [];
  for (let i = all.length - 1; i >= 0 && feed.length < 200; i--) {
    const e = all[i];
    const k = keyOf(e);
    const dedup = `${k}|${e.type}|${e.url}|${Math.floor(e.t / (3 * 60 * 1000))}`;
    if (seen.has(dedup)) continue;
    seen.add(dedup);
    const ua = parseUA(e.userAgent);
    feed.push({
      id: e.id,
      type: e.type === 'play' ? 'play' : 'view',
      series: pageName(e),
      isSeries: !!seriesOf(e),
      season: e.season || 1,
      episode: e.episode || 1,
      url: e.url,
      ip: e.ip,
      visitor: k.startsWith('v:') ? k.slice(2, 10) : null,
      isNew: firstSeen.get(k) === e.t,
      device: ua.device,
      os: ua.os,
      browser: ua.browser,
      country: e.country || null,
      source: sourceOf(e),
      server: e.server ? (SERVER_NAMES[e.server] || e.server) : null,
      voice: e.voice ? (VOICE_NAMES[e.voice] || e.voice) : null,
      at: e.visitedAt
    });
  }

  const firstWithVid = all.find((e) => e.vid);

  return {
    range,
    label: p.label,
    generatedAt: new Date(now).toISOString(),
    period: { start: new Date(p.start).toISOString(), end: new Date(p.end).toISOString() },
    kpis: { current: finalize(cur, firstSeen, p.start), previous: finalize(prev, firstSeen, p.prevStart) },
    chart,
    online: { now: onlineKeys.size, pages: rank(onlinePages, 4) },
    series: Object.keys(SERIES_NAMES).map((slug) => ({
      slug,
      name: SERIES_NAMES[slug],
      views: bySeries.get(slug)?.views || 0,
      plays: bySeries.get(slug)?.plays || 0
    })),
    topEpisodes: rank(episodes, 10).map(({ name, value }) => {
      const [s, season, ep] = name.split('|');
      return { series: SERIES_NAMES[s] || s, season: Number(season), episode: Number(ep), plays: value };
    }),
    sources: rank(sources, 8),
    devices: rank(devices, 4),
    os: rank(oses, 6),
    browsers: rank(browsers, 6),
    countries: rank(countries, 8).map(({ name, value }) => ({ code: name, name: COUNTRY_NAMES[name] || (name === '??' ? 'Не определено' : name), value })),
    hours,
    servers: rank(servers, 5),
    voices: rank(voices, 8),
    feed,
    meta: {
      storedEvents: all.length,
      oldestEvent: all[0]?.visitedAt || null,
      detailedSince: firstWithVid?.visitedAt || null
    }
  };
}
