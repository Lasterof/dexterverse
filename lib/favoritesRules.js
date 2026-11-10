// Favourites rules shared by the browser and the server. No fs, no window.
//
// A record is { on, at }: `on: false` is kept as a tombstone so that removing a favourite
// on one device is not undone by an older copy on another.

const EPISODE_RE = /^(dexter|new-blood|original-sin|resurrection)_s(\d{1,2})_e(\d{1,3})$/;
const SERIES_RE = /^series:(dexter|new-blood|original-sin|resurrection)$/;
export const MAX_FAVORITES = 500;

export const episodeFavKey = (slug, season, episode) => `${slug}_s${Number(season)}_e${Number(episode)}`;
export const seriesFavKey = (slug) => `series:${slug}`;

/** Rebuilds client-sent records field by field; anything unexpected is dropped. */
export function sanitizeFavorites(items, now, isRealEpisode = () => true) {
  const clean = {};
  if (!items || typeof items !== 'object' || Array.isArray(items)) return clean;
  for (const [key, r] of Object.entries(items)) {
    if (!r || typeof r !== 'object') continue;
    const ep = EPISODE_RE.exec(key);
    if (ep ? !isRealEpisode(ep[1], Number(ep[2]), Number(ep[3])) : !SERIES_RE.test(key)) continue;
    const at = Number(r.at);
    clean[key] = {
      on: r.on === true,
      // A wrong clock on one device must not pin its record as "newest" forever.
      at: Number.isFinite(at) && at > 0 ? Math.min(Math.round(at), now) : 0
    };
    if (Object.keys(clean).length >= MAX_FAVORITES) break;
  }
  return clean;
}

/** The most recently changed record wins for each key. */
export function mergeFavorites(base, incoming) {
  const merged = { ...(base || {}) };
  for (const [key, r] of Object.entries(incoming || {})) {
    if (!merged[key] || (r.at || 0) > (merged[key].at || 0)) merged[key] = r;
  }
  return merged;
}

/** Keys that are switched on, newest first. `kind`: 'episode' | 'series'. */
export function activeFavorites(map, kind = 'episode') {
  const re = kind === 'series' ? SERIES_RE : EPISODE_RE;
  return Object.entries(map || {})
    .filter(([key, r]) => r?.on && re.test(key))
    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
    .map(([key]) => key);
}

export function parseEpisodeFavKey(key) {
  const m = EPISODE_RE.exec(key);
  return m ? { slug: m[1], season: Number(m[2]), episode: Number(m[3]) } : null;
}
