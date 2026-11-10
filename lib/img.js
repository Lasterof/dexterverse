// TMDB images go through the wsrv.nl CDN: image.tmdb.org is slow or blocked for part of
// the audience, and wsrv resizes and converts to webp.
const TMDB_SIZE = /(image\.tmdb\.org\/t\/p\/)w(\d+)\//;

export function img(url, width) {
  if (!url) return '';
  if (!url.includes('image.tmdb.org')) return url;
  // The catalogue stores 500px stills. For anything wider, ask TMDB for the original
  // and let the CDN scale it down, instead of stretching the small file.
  const sized = TMDB_SIZE.exec(url);
  const source = width && sized && width > Number(sized[2]) ? url.replace(TMDB_SIZE, '$1original/') : url;
  const params = new URLSearchParams({ url: source });
  if (width) params.set('w', String(width));
  params.set('output', 'webp');
  return `https://wsrv.nl/?${params.toString()}`;
}
