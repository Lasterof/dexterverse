// Favourite episodes and bookmarked series: kept in this browser, synced to the account when signed in.
import { mergeFavorites, activeFavorites, episodeFavKey, seriesFavKey } from './favoritesRules.js';

const KEY = 'dexter_favorites';
const KEY_SYNC = 'dexter_favorites_synced';
const LEGACY_EPISODES = 'dexter_fav_episodes'; // arrays from before the account sync
const LEGACY_SERIES = 'dexter_bookmarks';
export const FAV_EVENT = 'dexter-favorites';

export const favKey = episodeFavKey;

function read() {
  if (typeof window === 'undefined') return {};
  try {
    let map = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};

    // One-time move of the old array format
    const oldEpisodes = localStorage.getItem(LEGACY_EPISODES);
    const oldSeries = localStorage.getItem(LEGACY_SERIES);
    if (oldEpisodes || oldSeries) {
      const at = Date.now();
      for (const key of JSON.parse(oldEpisodes || '[]')) if (!map[key]) map[key] = { on: true, at };
      for (const slug of JSON.parse(oldSeries || '[]')) if (!map[seriesFavKey(slug)]) map[seriesFavKey(slug)] = { on: true, at };
      localStorage.setItem(KEY, JSON.stringify(map));
      localStorage.removeItem(LEGACY_EPISODES);
      localStorage.removeItem(LEGACY_SERIES);
    }
    return map;
  } catch {
    return {};
  }
}

function write(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(FAV_EVENT));
  } catch {}
}

/** Keys of favourite episodes, newest first. */
export function getFavorites() {
  return activeFavorites(read(), 'episode');
}

/** Slugs of bookmarked series. */
export function getBookmarkedSeries() {
  return activeFavorites(read(), 'series').map((key) => key.slice('series:'.length));
}

function toggle(key) {
  const map = read();
  const on = !map[key]?.on;
  write({ ...map, [key]: { on, at: Date.now() } });
  return on;
}

// Both return true when the item is a favourite after the call.
export const toggleFavorite = (slug, season, episode) => toggle(episodeFavKey(slug, season, episode));
export const toggleSeriesBookmark = (slug) => toggle(seriesFavKey(slug));

/** Runs `onChange` when favourites change here or in another tab. Returns the unsubscribe function. */
export function subscribeFavorites(onChange) {
  const onStorage = (e) => { if (e.key === KEY || e.key === null) onChange(); };
  window.addEventListener(FAV_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FAV_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

let syncing = false;

/**
 * Send local changes to the account and take back the merged list.
 * `pull` makes the request even when nothing changed locally (page load).
 */
export async function syncFavorites(userId, pull = false) {
  if (typeof window === 'undefined' || !userId || syncing) return;
  syncing = true;
  try {
    let mark = {};
    try { mark = JSON.parse(localStorage.getItem(KEY_SYNC) || '{}'); } catch {}
    const since = mark.uid === userId ? mark.at || 0 : 0;
    const items = Object.fromEntries(Object.entries(read()).filter(([, r]) => (r.at || 0) > since));
    if (!pull && Object.keys(items).length === 0) return;

    const startedAt = Date.now();
    const res = await fetch('/api/favorites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
      keepalive: true
    });
    if (!res.ok) return;
    const { favorites } = await res.json();
    // Re-read: the viewer may have toggled something while the request was in flight.
    const before = JSON.stringify(read());
    const merged = mergeFavorites(read(), favorites);
    localStorage.setItem(KEY_SYNC, JSON.stringify({ uid: userId, at: startedAt }));
    if (JSON.stringify(merged) !== before) write(merged);
  } catch {
    // offline: local favourites stay and go up on the next sync
  } finally {
    syncing = false;
  }
}

/** Forget this browser's favourites on sign-out (shared devices). */
export function clearLocalFavorites() {
  if (typeof window === 'undefined') return;
  try {
    for (const k of [KEY, KEY_SYNC, LEGACY_EPISODES, LEGACY_SERIES]) localStorage.removeItem(k);
    window.dispatchEvent(new Event(FAV_EVENT));
  } catch {}
}
