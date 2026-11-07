import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR } from './db.js';

const PAGE_VIEWS_FILE = path.join(DATA_DIR, 'page_views.json');
const PAGE_VIEWS_BAK_FILE = path.join(DATA_DIR, 'page_views.json.bak');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

// In-memory cache for antifraud: cacheKey -> lastVisitTimestamp
const antifraudCache = new Map();
const COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes cooldown for identical action from same IP

function atomicWriteFileSync(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  }
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    fs.writeFileSync(tempPath, content, 'utf-8');
    fs.renameSync(tempPath, filePath);
  } catch (err) {
    try {
      fs.copyFileSync(tempPath, filePath);
      fs.unlinkSync(tempPath);
    } catch {
      fs.writeFileSync(filePath, content, 'utf-8');
    }
  } finally {
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch {}
    }
  }
}

function ensureAnalyticsFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
  }

  if (!fs.existsSync(PAGE_VIEWS_FILE)) {
    if (fs.existsSync(PAGE_VIEWS_BAK_FILE)) {
      try {
        fs.copyFileSync(PAGE_VIEWS_BAK_FILE, PAGE_VIEWS_FILE);
        return;
      } catch {}
    }
    try {
      atomicWriteFileSync(PAGE_VIEWS_FILE, JSON.stringify([], null, 2));
    } catch {}
  }
}

function isStaticAssetUrl(url) {
  if (!url) return false;
  return /\.(png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|json|webp|txt|xml|mp4|webm|m3u8|ts|php)$/i.test(url);
}

function isBotProbeUrl(url) {
  if (!url) return false;
  const lower = url.toLowerCase();
  return lower.includes('wp-') || 
         lower.includes('php') || 
         lower.includes('.env') || 
         lower.includes('xmlrpc') || 
         lower.includes('setup') || 
         lower.includes('install') || 
         lower.includes('myadmin') ||
         lower.includes('cgi-bin') ||
         lower.includes('.git');
}

export function getPageViews() {
  ensureAnalyticsFiles();

  // 1. Try reading primary file
  try {
    if (fs.existsSync(PAGE_VIEWS_FILE)) {
      const raw = fs.readFileSync(PAGE_VIEWS_FILE, 'utf-8');
      if (raw && raw.trim().length > 2) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading page_views.json:', err);
  }

  // 2. Fallback to .bak file
  try {
    if (fs.existsSync(PAGE_VIEWS_BAK_FILE)) {
      const rawBak = fs.readFileSync(PAGE_VIEWS_BAK_FILE, 'utf-8');
      if (rawBak && rawBak.trim().length > 2) {
        const parsedBak = JSON.parse(rawBak);
        if (Array.isArray(parsedBak) && parsedBak.length > 0) {
          console.warn('Recovered analytics from .bak file');
          return parsedBak;
        }
      }
    }
  } catch {}

  // 3. Fallback to latest snapshot in backups/
  try {
    if (fs.existsSync(BACKUPS_DIR)) {
      const files = fs.readdirSync(BACKUPS_DIR)
        .filter(f => f.startsWith('page_views_') && f.endsWith('.json'))
        .sort().reverse();
      if (files.length > 0) {
        const latestSnapshot = path.join(BACKUPS_DIR, files[0]);
        const rawSnap = fs.readFileSync(latestSnapshot, 'utf-8');
        const parsedSnap = JSON.parse(rawSnap);
        if (Array.isArray(parsedSnap) && parsedSnap.length > 0) {
          console.warn('Recovered analytics from backup snapshot:', files[0]);
          return parsedSnap;
        }
      }
    }
  } catch {}

  return [];
}

export function savePageViews(views) {
  ensureAnalyticsFiles();
  if (!Array.isArray(views)) return;
  try {
    const serialized = JSON.stringify(views, null, 2);
    atomicWriteFileSync(PAGE_VIEWS_FILE, serialized);

    // Save .bak file
    try { fs.copyFileSync(PAGE_VIEWS_FILE, PAGE_VIEWS_BAK_FILE); } catch {}

    // Daily snapshot backup
    if (!fs.existsSync(BACKUPS_DIR)) {
      try { fs.mkdirSync(BACKUPS_DIR, { recursive: true }); } catch {}
    }
    const today = new Date().toISOString().slice(0, 10);
    const snapshotPath = path.join(BACKUPS_DIR, `page_views_${today}.json`);
    if (!fs.existsSync(snapshotPath) && views.length > 5) {
      try { fs.copyFileSync(PAGE_VIEWS_FILE, snapshotPath); } catch {}
    }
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
  if (url.startsWith('/new-blood') || url.includes('series=new-blood')) return 'Декстер: Новая кровь';
  if (url.startsWith('/original-sin') || url.includes('series=original-sin')) return 'Декстер: Первородный грех';
  if (url.startsWith('/resurrection') || url.includes('series=resurrection')) return 'Декстер: Воскрешение';
  if (url.includes('series=dexter-original')) return 'Декстер (Оригинал)';

  return url;
}

// Kazakhstan (UTC+5) date formatter: YYYY-MM-DD
export function getKzDateString(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const kzTime = new Date(d.getTime() + (5 * 3600000));
  const year = kzTime.getUTCFullYear();
  const month = String(kzTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(kzTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Universal event recorder for page views AND video playback launches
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
  userAgent,
  vid,
  country,
  ref,
  utm,
  voice
}) {
  if (!url && !mediaId) return { recorded: false, error: 'No URL or mediaId provided' };

  const cleanUrl = (url || '/').split('#')[0] || '/';

  if (
    cleanUrl.startsWith('/admin') ||
    cleanUrl.startsWith('/api') ||
    isStaticAssetUrl(cleanUrl) ||
    isBotProbeUrl(cleanUrl)
  ) {
    return { recorded: false, ignored: true };
  }

  const clientIp = (ip || '127.0.0.1').trim();
  const eventType = type === 'play' ? 'play' : 'view';
  let effectiveMediaId = mediaId ? String(mediaId) : 'dexter';
  
  // Specific target key: separate by exact series, season, episode, or URL
  const targetKey = eventType === 'play' 
    ? `${effectiveMediaId}_s${season || 1}_e${episode || 1}` 
    : cleanUrl;
  // Dedupe per visitor (cookie id) when known, so people sharing one IP are not merged
  const who = vid ? `v:${vid}` : `ip:${clientIp}`;
  const cacheKey = `${who}::${eventType}::${targetKey}`;
  const now = Date.now();

  // Fast memory cache check (3 minutes cooldown for identical exact action)
  const lastMemoryVisit = antifraudCache.get(cacheKey);
  if (lastMemoryVisit && (now - lastMemoryVisit) < COOLDOWN_MS) {
    return { recorded: false, antifraud: true, reason: 'Already counted within 3 minutes' };
  }

  ensureAnalyticsFiles();
  const views = getPageViews();

  // Disk check (across server restarts)
  const recentDiskEvent = views.find(v => 
    (vid ? v.vid === vid : v.ip === clientIp) && 
    (v.type || 'view') === eventType &&
    (eventType === 'play' ? (v.mediaId === effectiveMediaId && v.season === season && v.episode === episode) : v.url === cleanUrl) && 
    (now - new Date(v.visitedAt).getTime()) < COOLDOWN_MS
  );

  if (recentDiskEvent) {
    antifraudCache.set(cacheKey, new Date(recentDiskEvent.visitedAt).getTime());
    return { recorded: false, antifraud: true, reason: 'Already counted within 3 minutes' };
  }

  antifraudCache.set(cacheKey, now);

  if (antifraudCache.size > 20000) {
    for (const [key, timestamp] of antifraudCache.entries()) {
      if (now - timestamp > COOLDOWN_MS) {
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
    vid: vid ? String(vid).slice(0, 40) : undefined,
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    ref: ref ? String(ref).slice(0, 120) : undefined,
    utm: utm ? String(utm).slice(0, 60) : undefined,
    voice: voice ? String(voice).slice(0, 30) : undefined,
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
  const rawEvents = getPageViews();
  // Filter out any bot scanner URLs
  const allEvents = rawEvents.filter(e => !isBotProbeUrl(e.url));
  const now = new Date();

  const todayStr = getKzDateString(now);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = getKzDateString(yesterdayDate);

  const pageViews = allEvents.filter(e => (e.type || 'view') === 'view');
  const videoPlays = allEvents.filter(e => e.type === 'play');

  // Today
  const todayVisits = pageViews.filter(v => getKzDateString(v.visitedAt) === todayStr);
  const todayPlaysList = videoPlays.filter(v => getKzDateString(v.visitedAt) === todayStr);
  const todayViews = todayVisits.length;
  const todayPlays = todayPlaysList.length;

  // Yesterday
  const yesterdayVisits = pageViews.filter(v => getKzDateString(v.visitedAt) === yesterdayStr);
  const yesterdayPlaysList = videoPlays.filter(v => getKzDateString(v.visitedAt) === yesterdayStr);
  const yesterdayViews = yesterdayVisits.length;
  const yesterdayPlays = yesterdayPlaysList.length;

  const todayUniqueIps = new Set(todayVisits.map(v => v.ip));
  const uniqueVisitors = todayUniqueIps.size;
  const yesterdayUnique = new Set(yesterdayVisits.map(v => v.ip)).size;

  const todayViewsWithoutPlay = Math.max(0, todayViews - todayPlays);
  const playConversion = todayViews > 0 ? Math.min(100, Math.round((todayPlays / todayViews) * 100)) : 0;

  // 7-day timeline (Kazakhstan UTC+5)
  const chartLabels = [];
  const chartViews = [];
  const chartPlays = [];
  const chartUniques = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dayStr = getKzDateString(d);
    
    const kzTime = new Date(d.getTime() + (5 * 3600000));
    const dayOfMonth = String(kzTime.getUTCDate()).padStart(2, '0');
    const month = String(kzTime.getUTCMonth() + 1).padStart(2, '0');
    
    const label = i === 0 ? 'Сегодня' : `${dayOfMonth}.${month}`;
    chartLabels.push(label);

    const dayViewsList = pageViews.filter(v => getKzDateString(v.visitedAt) === dayStr);
    chartViews.push(dayViewsList.length);

    const dayPlaysList = videoPlays.filter(v => getKzDateString(v.visitedAt) === dayStr);
    chartPlays.push(dayPlaysList.length);

    const dayUniques = new Set(dayViewsList.map(v => v.ip)).size;
    chartUniques.push(dayUniques);
  }

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const last7DaysVisits = pageViews.filter(v => new Date(v.visitedAt) >= sevenDaysAgo);
  const totalUnique7Days = new Set(last7DaysVisits.map(v => v.ip)).size;

  // Recent Live Events Feed (latest 100 events, keep both view and play, dedup only rapid identical actions within 3 min)
  const seenEventKeys = new Set();
  const dedupedEvents = [];

  for (const e of allEvents) {
    const targetKey = `${e.mediaId || e.url}_s${e.season || 1}_e${e.episode || 1}`;
    const eventTime = new Date(e.visitedAt).getTime();
    const timeBucket = Math.floor(eventTime / (3 * 60 * 1000)); // 3-minute bucket
    // Note: includes event type so Play and View are NEVER squashed together!
    const dedupKey = `${e.ip}::${e.type || 'view'}::${targetKey}::${timeBucket}`;

    if (!seenEventKeys.has(dedupKey)) {
      seenEventKeys.add(dedupKey);
      dedupedEvents.push(e);
    }
  }

  const recentEvents = dedupedEvents.slice(0, 150).map(e => {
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
