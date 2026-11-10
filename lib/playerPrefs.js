// Viewer's player choices, kept in this browser.
const KEY = 'dexter_player_prefs';

export function getPlayerPrefs() {
  if (typeof window === 'undefined') return {};
  try {
    const prefs = JSON.parse(localStorage.getItem(KEY) || '{}');
    return prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {};
  } catch {
    return {};
  }
}

export function setPlayerPref(name, value) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getPlayerPrefs(), [name]: value }));
  } catch {}
}
