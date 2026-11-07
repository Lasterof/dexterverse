// lib/watchHistory.js
// Client-side watch progress and resume tracking (localStorage)

const STORAGE_KEY_SESSIONS = 'dexter_watch_history';
const STORAGE_KEY_LAST = 'dexter_last_watched';

/**
 * Format seconds to MM:SS or HH:MM:SS
 */
export function formatTime(seconds) {
  if (!seconds || isNaN(seconds) || seconds < 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Get all progress data
 */
export function getAllProgress() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

/**
 * Get progress for a specific episode
 */
export function getEpisodeProgress(seriesSlug, season, episode) {
  const all = getAllProgress();
  const key = `${seriesSlug}_s${season}_e${episode}`;
  return all[key] || null;
}

/**
 * Save progress for an episode
 */
export function saveEpisodeProgress(seriesSlug, season, episode, currentTime, duration, title = '', voice = null) {
  if (typeof window === 'undefined' || !currentTime || currentTime < 5) return;
  try {
    const all = getAllProgress();
    const key = `${seriesSlug}_s${season}_e${episode}`;
    const percent = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;
    const isCompleted = percent >= 88;

    const existing = all[key] || {};
    const record = {
      seriesSlug,
      season: Number(season),
      episode: Number(episode),
      voice: voice || existing.voice || undefined,
      currentTime: Math.round(currentTime),
      duration: Math.round(duration || 0),
      percent,
      isCompleted,
      title,
      updatedAt: Date.now()
    };

    all[key] = record;
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(all));

    // Also update last state for this series
    saveSeriesState(seriesSlug, { season, episode, voice: record.voice });

    // Also update global last watched episode
    localStorage.setItem(STORAGE_KEY_LAST, JSON.stringify(record));
  } catch (e) {
    // quota exceeded or private mode
  }
}

/**
 * Get last watched state for a specific series
 */
export function getLastSeriesState(seriesSlug) {
  if (typeof window === 'undefined' || !seriesSlug) return null;
  try {
    const raw = localStorage.getItem(`dexter_last_state_${seriesSlug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.season) return parsed;
    }
    // Fallback: look for most recently updated session in watch history
    const all = getAllProgress();
    const matches = Object.values(all)
      .filter((item) => item.seriesSlug === seriesSlug && item.season)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (matches.length > 0) return matches[0];
  } catch (e) {}
  return null;
}

/**
 * Save current series state (season, episode, voice) immediately on selection
 */
export function saveSeriesState(seriesSlug, { season, episode, voice }) {
  if (typeof window === 'undefined' || !seriesSlug) return;
  try {
    const key = `dexter_last_state_${seriesSlug}`;
    let prev = {};
    try {
      const raw = localStorage.getItem(key);
      if (raw) prev = JSON.parse(raw);
    } catch {}

    const updated = {
      ...prev,
      seriesSlug,
      season: season ? Number(season) : (prev.season ? Number(prev.season) : 1),
      episode: episode ? Number(episode) : (prev.episode ? Number(prev.episode) : 1),
      voice: voice !== undefined && voice !== null ? voice : prev.voice,
      updatedAt: Date.now()
    };

    localStorage.setItem(key, JSON.stringify(updated));
    localStorage.setItem('dexter_last_state', JSON.stringify(updated));
  } catch (e) {}
}

/**
 * Get the global last watched episode across the site
 */
export function getLastWatched() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LAST);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
