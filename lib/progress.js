// Watch-progress rules shared by the browser and the server. No fs, no window.

const KEY_RE = /^(dexter|new-blood|original-sin|resurrection)_s(\d{1,2})_e(\d{1,3})$/;
const num = (v, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), max) : 0;
};

/** Rebuilds client-sent records field by field; anything unexpected is dropped. */
export function sanitizeProgress(items, now, isRealEpisode = () => true) {
  const clean = {};
  if (!items || typeof items !== 'object' || Array.isArray(items)) return clean;
  for (const [key, r] of Object.entries(items)) {
    const m = KEY_RE.exec(key);
    if (!m || !r || typeof r !== 'object' || !isRealEpisode(m[1], Number(m[2]), Number(m[3]))) continue;
    clean[key] = {
      seriesSlug: m[1],
      season: Number(m[2]),
      episode: Number(m[3]),
      voice: typeof r.voice === 'string' && /^[\w-]{1,32}$/.test(r.voice) ? r.voice : undefined,
      currentTime: num(r.currentTime, 86400),
      duration: num(r.duration, 86400),
      percent: num(r.percent, 100),
      isCompleted: r.isCompleted === true,
      // A wrong clock on one device must not pin its record as "newest" forever.
      updatedAt: num(r.updatedAt, now)
    };
  }
  return clean;
}

/** The most recently updated record wins for each episode. */
export function mergeProgress(base, incoming) {
  const merged = { ...base };
  for (const [key, r] of Object.entries(incoming || {})) {
    if (!merged[key] || (r.updatedAt || 0) > (merged[key].updatedAt || 0)) merged[key] = r;
  }
  return merged;
}
