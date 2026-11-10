// One way to report a view or a play to our own analytics. Never throws, never blocks navigation.
export function track(event) {
  if (typeof window === 'undefined') return;
  try {
    const payload = JSON.stringify(event);
    if (typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/analytics/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
    }
  } catch {}
}
