// lib/watchHistory.js
// Client-side watch progress and resume tracking (localStorage), synced to the account when signed in
import { mergeProgress } from './progress.js';

const STORAGE_KEY_SESSIONS = 'dexter_watch_history';
const STORAGE_KEY_LAST = 'dexter_last_watched';
const STORAGE_KEY_SYNC = 'dexter_progress_synced';
export const PROGRESS_EVENT = 'dexter-progress';

function announce() {
  try { window.dispatchEvent(new Event(PROGRESS_EVENT)); } catch {}
}

/** Runs `onChange` when the history changes here or in another tab. Returns the unsubscribe function. */
export function subscribeProgress(onChange) {
  const onStorage = (e) => { if (e.key === STORAGE_KEY_SESSIONS || e.key === STORAGE_KEY_LAST || e.key === null) onChange(); };
  window.addEventListener(PROGRESS_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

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
    announce();
  } catch (e) {
    // quota exceeded or private mode
  }
}

/**
 * Mark an episode watched or not watched by hand (the card's tick).
 * Un-watching keeps a zeroed record: it has to win over the old one when histories merge.
 */
export function setEpisodeWatched(seriesSlug, season, episode, watched) {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllProgress();
    const key = `${seriesSlug}_s${season}_e${episode}`;
    const prev = all[key] || {};
    const duration = prev.duration || 0;
    all[key] = {
      seriesSlug,
      season: Number(season),
      episode: Number(episode),
      voice: prev.voice,
      currentTime: watched ? duration : 0,
      duration,
      percent: watched ? 100 : 0,
      isCompleted: Boolean(watched),
      title: prev.title || '',
      updatedAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(all));
    // "Continue" must not point at an episode that was just reset or finished by hand
    const last = getLastWatched();
    if (last && last.seriesSlug === seriesSlug && Number(last.season) === Number(season) && Number(last.episode) === Number(episode)) {
      localStorage.removeItem(STORAGE_KEY_LAST);
    }
    announce();
  } catch (e) {}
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

function applyNewestState(all) {
  const newestBySeries = {};
  for (const r of Object.values(all)) {
    if (!newestBySeries[r.seriesSlug] || r.updatedAt > newestBySeries[r.seriesSlug].updatedAt) newestBySeries[r.seriesSlug] = r;
  }
  const newest = Object.values(newestBySeries).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (newest && newest.updatedAt > (getLastWatched()?.updatedAt || 0)) {
    localStorage.setItem(STORAGE_KEY_LAST, JSON.stringify(newest));
  }
  for (const [slug, r] of Object.entries(newestBySeries)) {
    const key = `dexter_last_state_${slug}`;
    let prev = {};
    try { prev = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
    if (r.updatedAt > (prev.updatedAt || 0)) {
      localStorage.setItem(key, JSON.stringify({ ...prev, seriesSlug: slug, season: r.season, episode: r.episode, voice: r.voice || prev.voice, updatedAt: r.updatedAt }));
    }
  }
}

let syncing = false;

/**
 * Send local changes to the account and take back the merged history.
 * `pull` makes the request even when nothing changed locally (page load).
 */
export async function syncProgress(userId, pull = false) {
  if (typeof window === 'undefined' || !userId || syncing) return;
  syncing = true;
  try {
    let mark = {};
    try { mark = JSON.parse(localStorage.getItem(STORAGE_KEY_SYNC) || '{}'); } catch {}
    const since = mark.uid === userId ? mark.at || 0 : 0;
    const items = Object.fromEntries(Object.entries(getAllProgress()).filter(([, r]) => (r.updatedAt || 0) > since));
    if (!pull && Object.keys(items).length === 0) return;

    const startedAt = Date.now();
    const res = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
      keepalive: true // so the last update survives closing the tab
    });
    if (!res.ok) return;
    const { progress } = await res.json();

    // Re-read: the player may have saved while the request was in flight.
    const merged = mergeProgress(getAllProgress(), progress);
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(merged));
    localStorage.setItem(STORAGE_KEY_SYNC, JSON.stringify({ uid: userId, at: startedAt }));
    applyNewestState(merged);
    announce();
  } catch (e) {
    // offline: local history stays and goes up on the next sync
  } finally {
    syncing = false;
  }
}

/**
 * Forget this browser's history on sign-out, so the next person on a shared device doesn't see it.
 */
export function clearLocalProgress() {
  if (typeof window === 'undefined') return;
  try {
    Object.keys(localStorage)
      .filter((k) => k === STORAGE_KEY_SESSIONS || k === STORAGE_KEY_LAST || k === STORAGE_KEY_SYNC || k.startsWith('dexter_last_state'))
      .forEach((k) => localStorage.removeItem(k));
    announce();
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
