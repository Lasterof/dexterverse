// Which player servers failed recently in this browser, so the page does not retry a dead
// one on every episode. Kept for a few minutes only: a server that came back must not stay hidden.

const KEY = 'dexter_servers_down';
export const DOWN_FOR_MS = 5 * 60 * 1000;

function read(storage) {
  try {
    const map = JSON.parse(storage?.getItem(KEY) || '{}');
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  } catch {
    return {};
  }
}

const browserStorage = () => (typeof window === 'undefined' ? null : window.sessionStorage);

export function isServerDown(id, now = Date.now(), storage = browserStorage()) {
  const at = Number(read(storage)[id]);
  return Number.isFinite(at) && now - at < DOWN_FOR_MS;
}

export function markServerDown(id, now = Date.now(), storage = browserStorage()) {
  try {
    const map = Object.fromEntries(Object.entries(read(storage)).filter(([, at]) => now - Number(at) < DOWN_FOR_MS));
    storage?.setItem(KEY, JSON.stringify({ ...map, [id]: now }));
  } catch {}
}

export function clearServerDown(id, storage = browserStorage()) {
  try {
    const { [id]: _removed, ...rest } = read(storage);
    storage?.setItem(KEY, JSON.stringify(rest));
  } catch {}
}

/** First server of the preference list that is present and not marked down. */
export function pickFallback(preference, available, failedId, now = Date.now(), storage = browserStorage()) {
  return preference.find((id) => id !== failedId && available.includes(id) && !isServerDown(id, now, storage)) || null;
}
