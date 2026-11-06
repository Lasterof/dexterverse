// Minimal in-memory fixed-window rate limiter (single pm2 process).
const buckets = new Map();

export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now - entry.start >= windowMs) {
    buckets.set(key, { start: now, count: 1 });
    if (buckets.size > 50000) {
      for (const [k, v] of buckets) {
        if (now - v.start >= windowMs) buckets.delete(k);
      }
    }
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

// Behind Cloudflare: cf-connecting-ip is set by Cloudflare and can't be spoofed
// by the client as long as the origin only accepts traffic from Cloudflare.
export function getClientIp(request) {
  const cf = request.headers.get('cf-connecting-ip');
  const real = request.headers.get('x-real-ip');
  const fwd = request.headers.get('x-forwarded-for');
  return (cf || real || (fwd ? fwd.split(',')[0] : '') || '127.0.0.1').trim();
}
