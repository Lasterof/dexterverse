// TMDB images go through the wsrv.nl CDN (same as KinoNova): image.tmdb.org is
// slow or blocked for part of the audience, and wsrv resizes + converts to webp.
export function img(url, width) {
  if (!url) return '';
  if (!url.includes('image.tmdb.org')) return url;
  const params = new URLSearchParams({ url });
  if (width) params.set('w', String(width));
  params.set('output', 'webp');
  return `https://wsrv.nl/?${params.toString()}`;
}
