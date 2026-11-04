import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR } from './db.js';

const PAGE_VIEWS_FILE = path.join(DATA_DIR, 'page_views.json');

// In-memory cache for ultra-fast antifraud lookups: cacheKey -> lastVisitTimestamp
const antifraudCache = new Map();
const ONE_HOUR_MS = 60 * 60 * 1000;

function ensureAnalyticsFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
  }

  if (!fs.existsSync(PAGE_VIEWS_FILE)) {
    try {
      fs.writeFileSync(PAGE_VIEWS_FILE, JSON.stringify([], null, 2), 'utf-8');
    } catch {}
  }
}

function isStaticAssetUrl(url) {
  if (!url) return false;
  return /\.(png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|json|webp|txt|xml|mp4|webm|m3u8|ts)$/i.test(url);
}

export function getPageViews() {
  ensureAnalyticsFiles();
  try {
    const raw = fs.readFileSync(PAGE_VIEWS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function savePageViews(views) {
  ensureAnalyticsFiles();
  try {
    fs.writeFileSync(PAGE_VIEWS_FILE, JSON.stringify(views, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save page views:', err);
  }
}

function normalizeTitle(rawTitle, url, season, episode) {
  if (rawTitle && rawTitle.trim()) {
    let t = rawTitle
      .replace(/\s*\|\s*DEXTER FAN.*$/i, '')
      .replace(/\s*—\s*Смотреть онлайн.*$/i, '')
      .replace(/^Открыто:\s*/i, '')
      .trim();
    if (t) {
      if (season && episode && !t.includes('Сезон')) {
        return `${t} (Сезон ${season}, Серия ${episode})`;
      }
      return t;
    }
  }

  if (url === '/' || url === '') return 'Декстер (Оригинал)';
  if (url.includes('series=new-blood')) return 'Декстер: Новая кровь';
  if (url.includes('series=original-sin')) return 'Декстер: Первородный грех';
  if (url.includes('series=resurrection')) return 'Декстер: Воскрешение';
  if (url.includes('series=dexter-original')) return 'Декстер (Оригинал)';

  return url;
}

/**
 * Universal event recorder for page views AND video playback launches
 * Works for ALL visitors (registered and unregistered guests)
 */
export function recordEvent({ 
  type = 'view', 
  url = '/', 
  title, 
  mediaId, 
  mediaType = 'tv', 
  server, 
  season, 
  episode, 
  ip, 
  userAgent 
}) {
  if (!url && !mediaId) return { recorded: false, error: 'No URL or mediaId provided' };

  const cleanUrl = (url || '/').split('#')[0] || '/';

  if (
    cleanUrl.startsWith('/admin') ||
    cleanUrl.startsWith('/api') ||
    isStaticAssetUrl(cleanUrl)
  ) {
    return { recorded: false, ignored: true };
  }

  const clientIp = (ip || '127.0.0.1').trim();
  const eventType = type === 'play' ? 'play' : 'view';

  let effectiveMediaId = mediaId ? String(mediaId) : 'dexter';
  
  // Antifraud key per type + target (cooldown 1 hour for identical page view or series play)
  const targetKey = eventType === 'play' 
    ? `${effectiveMediaId}_s${season || 1}_e${episode || 1}` 
    : cleanUrl;
  const cacheKey = `${clientIp}::${eventType}::${targetKey}`;
  const now = Date.now();

  // Memory cache check
  const lastMemoryVisit = antifraudCache.get(cacheKey);
  if (lastMemoryVisit && (now - lastMemoryVisit) < ONE_HOUR_MS) {
    return { recorded: false, antifraud: true, reason: 'Already counted within the last hour' };
  }

  ensureAnalyticsFiles();
  const views = getPageViews();

  // Disk check (across server restarts)
  const recentDiskEvent = views.find(v => 
    v.ip === clientIp && 
    (v.type || 'view') === eventType &&
    (eventType === 'play' ? (v.mediaId === effectiveMediaId && v.season === season && v.episode === episode) : v.url === cleanUrl) && 
    (now - new Date(v.visitedAt).getTime()) < ONE_HOUR_MS
  );

  if (recentDiskEvent) {
    antifraudCache.set(cacheKey, new Date(recentDiskEvent.visitedAt).getTime());
    return { recorded: false, antifraud: true, reason: 'Already counted within the last hour' };
  }

  antifraudCache.set(cacheKey, now);

  if (antifraudCache.size > 20000) {
    for (const [key, timestamp] of antifraudCache.entries()) {
      if (now - timestamp > ONE_HOUR_MS) {
        antifraudCache.delete(key);
      }
    }
  }

  const finalTitle = normalizeTitle(title, cleanUrl, season, episode);

  const newRecord = {
    id: (eventType === 'play' ? 'play_' : 'pv_') + now + '_' + crypto.randomBytes(3).toString('hex'),
    type: eventType,
    url: cleanUrl,
    title: finalTitle.slice(0, 150),
    mediaId: effectiveMediaId,
    mediaType: mediaType || 'tv',
    server: server || null,
    season: season || 1,
    episode: episode || 1,
    ip: clientIp,
    userAgent: (userAgent || '').slice(0, 200),
    visitedAt: new Date(now).toISOString()
  };

  views.unshift(newRecord);

  // Keep last 40,000 events
  const trimmed = views.slice(0, 40000);
  savePageViews(trimmed);

  return { recorded: true, record: newRecord };
}

export function recordPageView(params) {
  return recordEvent({ ...params, type: 'view' });
}

export function recordPlayEvent(params) {
  return recordEvent({ ...params, type: 'play' });
}

export function getAnalyticsStats() {
  ensureAnalyticsFiles();
  const allEvents = getPageViews();
  const now = new Date();

  // Almaty / Kazakhstan time UTC+5
  const formatDay = (d) => {
    // Add 5 hours to get Kazakhstan local date string
    const utcTime = d.getTime() + (d.getTimezoneOffset() * 60000);
    const kzDate = new Date(utcTime + (5 * 3600000));
    const year = kzDate.getFullYear();
    const month = String(kzDate.getMonth() + 1).padStart(2, '0');
    const day = String(kzDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatDay(now);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = formatDay(yesterdayDate);

  const pageViews = allEvents.filter(e => (e.type || 'view') === 'view');
  const videoPlays = allEvents.filter(e => e.type === 'play');

  // Today
  const todayVisits = pageViews.filter(v => formatDay(new Date(v.visitedAt)) === todayStr);
  const todayPlaysList = videoPlays.filter(v => formatDay(new Date(v.visitedAt)) === todayStr);
  const todayViews = todayVisits.length;
  const todayPlays = todayPlaysList.length;

  // Yesterday
  const yesterdayVisits = pageViews.filter(v => formatDay(new Date(v.visitedAt)) === yesterdayStr);
  const yesterdayPlaysList = videoPlays.filter(v => formatDay(new Date(v.visitedAt)) === yesterdayStr);
  const yesterdayViews = yesterdayVisits.length;
  const yesterdayPlays = yesterdayPlaysList.length;

  const todayUniqueIps = new Set(todayVisits.map(v => v.ip));
  const uniqueVisitors = todayUniqueIps.size;
  const yesterdayUnique = new Set(yesterdayVisits.map(v => v.ip)).size;

  const todayViewsWithoutPlay = Math.max(0, todayViews - todayPlays);
  const playConversion = todayViews > 0 ? Math.min(100, Math.round((todayPlays / todayViews) * 100)) : 0;

  // 7-day timeline
  const chartLabels = [];
  const chartViews = [];
  const chartPlays = [];
  const chartUniques = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dayStr = formatDay(d);
    
    const utcTime = d.getTime() + (d.getTimezoneOffset() * 60000);
    const kzDate = new Date(utcTime + (5 * 3600000));
    const dayOfMonth = String(kzDate.getDate()).padStart(2, '0');
    const month = String(kzDate.getMonth() + 1).padStart(2, '0');
    
    const label = i === 0 ? 'Сегодня' : `${dayOfMonth}.${month}`;
    chartLabels.push(label);

    const dayViewsList = pageViews.filter(v => formatDay(new Date(v.visitedAt)) === dayStr);
    chartViews.push(dayViewsList.length);

    const dayPlaysList = videoPlays.filter(v => formatDay(new Date(v.visitedAt)) === dayStr);
    chartPlays.push(dayPlaysList.length);

    const dayUniques = new Set(dayViewsList.map(v => v.ip)).size;
    chartUniques.push(dayUniques);
  }

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const last7DaysVisits = pageViews.filter(v => new Date(v.visitedAt) >= sevenDaysAgo);
  const totalUnique7Days = new Set(last7DaysVisits.map(v => v.ip)).size;

  // Recent Live Events Feed (latest 100 events)
  const seenEventKeys = new Set();
  const dedupedEvents = [];

  for (const e of allEvents) {
    const targetKey = `${e.mediaId || e.url}_s${e.season || 1}_e${e.episode || 1}`;
    const eventTime = new Date(e.visitedAt).getTime();
    const timeBucket = Math.floor(eventTime / (2 * 60 * 60 * 1000));
    const dedupKey = `${e.ip}::${targetKey}::${timeBucket}`;

    if (!seenEventKeys.has(dedupKey)) {
      seenEventKeys.add(dedupKey);
      dedupedEvents.push(e);
    }
  }

  const recentEvents = dedupedEvents.slice(0, 100).map(e => {
    const ua = e.userAgent || '';
    let device = 'Компьютер Windows';
    let isMobile = false;
    if (/iphone/i.test(ua)) { device = 'iPhone'; isMobile = true; }
    else if (/ipad/i.test(ua)) { device = 'iPad'; isMobile = true; }
    else if (/android/i.test(ua)) { device = 'Android'; isMobile = true; }
    else if (/macintosh|mac os x/i.test(ua)) { device = 'Mac'; isMobile = false; }
    else if (/windows/i.test(ua)) { device = 'Windows'; isMobile = false; }
    else if (/linux/i.test(ua)) { device = 'Linux'; isMobile = false; }

    const isPlayEvent = e.type === 'play';

    return {
      id: e.id,
      title: e.title || 'Декстер (Оригинал)',
      url: e.url,
      ip: e.ip,
      device,
      isMobile,
      statusType: isPlayEvent ? 'play' : 'view_only',
      statusText: isPlayEvent ? '▶️ Запустил плеер (Play)' : 'Просто зашёл',
      season: e.season,
      episode: e.episode,
      visitedAt: e.visitedAt
    };
  });

  return {
    todayViews,
    yesterdayViews,
    totalViews: pageViews.length,
    todayPlays,
    yesterdayPlays,
    todayViewsWithoutPlay,
    uniqueVisitors,
    yesterdayUnique,
    totalUnique7Days,
    playConversion,
    chart: {
      labels: chartLabels,
      views: chartViews,
      plays: chartPlays,
      uniques: chartUniques
    },
    recentEvents
  };
}
