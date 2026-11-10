// Favourite episodes, kept in this browser (localStorage).
const KEY = 'dexter_fav_episodes';
export const FAV_EVENT = 'dexter-favorites';

export const favKey = (slug, season, episode) => `${slug}_s${season}_e${episode}`;

export function getFavorites() {
  if (typeof window === 'undefined') return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Returns true when the episode is a favourite after the call.
export function toggleFavorite(slug, season, episode) {
  const key = favKey(slug, season, episode);
  const list = getFavorites();
  const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FAV_EVENT));
  } catch {}
  return next.includes(key);
}
