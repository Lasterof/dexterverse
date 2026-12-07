// app/api/player/hdrezka/route.js
// Proxies and cleans HDRezka / Cinemar player for Dexter series.
// ?probe=1 only answers whether the source is reachable ({ ok, reason }), so the page can pick
// another server before showing a frame.

import { classifyUpstream, reasonMessage, UpstreamError } from '@/lib/hdrezkaHealth';

export const dynamic = 'force-dynamic';

// The HDRezka mirror changes from time to time: set HDREZKA_ORIGIN in the server environment
// (for example https://hdrezka.example) instead of editing this file.
const REZKA_ORIGIN = (process.env.HDREZKA_ORIGIN || 'https://lv.hdrezka.inc').replace(/\/+$/, '');

const REZKA_PAGES = {
  'tt0773262': '/serialy/6979-dekster.html',
  'tt14164730': '/serialy/54895-dekster-novaja-krov.html',
  'tt32252772': '/serialy/106344-dekster-pervorodnyj-greh.html',
  'tt33043892': '/serialy/106700-dekster-voskreshenie.html'
};

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const UPSTREAM_TIMEOUT_MS = 8000;
const PAGE_TTL_MS = 30 * 60 * 1000;   // iframe address of a series
const HTML_TTL_MS = 60 * 1000;        // Cinemar page: shared by the probe and the player that follows it
const FAILURE_TTL_MS = 2 * 60 * 1000; // after a refusal, answer from memory instead of asking again

// Global caches across requests
const cache = new Map();
const htmlCache = new Map();
const failures = new Map();

// One request to the source, with a deadline. Anything but a clean answer becomes an UpstreamError
// whose reason says what the site can do about it (challenge, blocked, moved, unavailable, timeout).
async function upstreamFetch(url, headers) {
  let res;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw new UpstreamError(classifyUpstream({ timedOut }).reason || 'unavailable', err?.message);
  }
  const mitigated = res.headers.get('cf-mitigated');
  const text = await res.text();
  const verdict = classifyUpstream({ status: res.status, mitigated, body: text });
  if (!verdict.ok) throw new UpstreamError(verdict.reason, `${new URL(url).host} answered ${res.status}`);
  return text;
}

async function getIframeUrl(imdb) {
  const cached = cache.get(imdb);
  if (cached && Date.now() < cached.expires) {
    return cached.url;
  }

  const pageUrl = REZKA_ORIGIN + (REZKA_PAGES[imdb] || REZKA_PAGES['tt0773262']);
  const html = await upstreamFetch(pageUrl, { 'User-Agent': USER_AGENT });
  const match = html.match(/<iframe[^>]*data-src=["']([^"']+)["']/i) || html.match(/<iframe[^>]*src=["']([^"']+)["']/i);
  if (!match) {
    throw new UpstreamError('parse', 'iframe not found');
  }

  const iframeUrl = match[1];
  cache.set(imdb, { url: iframeUrl, expires: Date.now() + PAGE_TTL_MS });
  return iframeUrl;
}

// The raw Cinemar player page for a series (the same for every episode), or an UpstreamError.
async function loadPlayerHtml(imdb) {
  const failed = failures.get(imdb);
  if (failed && Date.now() < failed.until) throw new UpstreamError(failed.reason, 'recent failure');

  const hit = htmlCache.get(imdb);
  if (hit && Date.now() < hit.expires) return hit.html;

  try {
    const iframeUrl = await getIframeUrl(imdb);
    const html = await upstreamFetch(iframeUrl, { 'User-Agent': USER_AGENT, 'Referer': `${REZKA_ORIGIN}/` });
    htmlCache.set(imdb, { html, expires: Date.now() + HTML_TTL_MS });
    failures.delete(imdb);
    return html;
  } catch (err) {
    if (err instanceof UpstreamError) {
      failures.set(imdb, { reason: err.reason, until: Date.now() + FAILURE_TTL_MS });
      cache.delete(imdb); // the address may have changed: look it up again next time
    }
    throw err;
  }
}

// The player frame when the source is closed: says so, and tells the page to open another server.
function unavailableResponse(reason) {
  const message = reasonMessage(reason);
  const payload = JSON.stringify({ event: 'unavailable', source: 'hdrezka', reason });
  return new Response(`<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
html,body{margin:0;height:100%;background:#0a0a0c;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
body{display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;box-sizing:border-box}
h2{font-size:18px;margin:0 0 6px}p{font-size:14px;color:#a3a3ad;margin:0;line-height:1.5}
</style></head>
<body><div role="alert"><h2>${message}</h2><p>Включаем другой сервер. Если ничего не произошло, выберите другой сервер над плеером.</p></div>
<script>try{parent.postMessage(${payload},location.origin)}catch(e){}</script>
</body></html>`, {
    // 200 on purpose: Cloudflare replaces any 5xx from the origin with its own error page
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function decodeCinemarFile(fileStr) {
  if (typeof fileStr === 'object') return fileStr;
  if (!fileStr || typeof fileStr !== 'string' || fileStr.indexOf('#2') !== 0) return null;
  try {
    let t = fileStr.substr(2);
    const dm = t.substr(0, 2);
    const _ml = Math.pow(2, 5);
    t = t.substr(2);

    function slice(str) {
      return str.split(String.fromCharCode(dm)).map(chunk => {
        const e = parseInt(chunk.slice(-1), 10);
        return chunk.length > _ml ? chunk.substr(2 * e, chunk.length - 3 * e - 1) + chunk.substr(0, e) : chunk;
      }).join('');
    }

    const raw = slice(t);
    const padding = raw.length % 4;
    const padded = padding ? raw + '='.repeat(4 - padding) : raw;
    const decoded = Buffer.from(padded, 'base64').toString('latin1');
    return JSON.parse(decodeURIComponent(escape(decoded)));
  } catch (e) {
    return null;
  }
}

function findTargetEpisodeItem(playlist, seasonNum, episodeNum) {
  if (!Array.isArray(playlist) || playlist.length === 0) return null;
  const sStr = String(seasonNum);
  const eStr = String(episodeNum);

  let seasonObj = playlist.find(s => {
    if (!s) return false;
    if (s.id === `s${sStr.padStart(2, '0')}`) return true;
    const t = (s.title || '').toLowerCase();
    return t.includes(`${sStr} сезон`) || t.includes(`сезон ${sStr}`);
  });

  if (!seasonObj) {
    seasonObj = playlist[seasonNum - 1] || playlist[0];
  }

  const episodes = seasonObj?.folder || (Array.isArray(seasonObj) ? seasonObj : null);
  if (!episodes || !Array.isArray(episodes)) return null;

  let episodeObj = episodes.find(e => {
    if (!e) return false;
    if (e.id === `s${sStr.padStart(2, '0')}e${eStr.padStart(2, '0')}`) return true;
    const t = (e.title || '').toLowerCase();
    return t.includes(`${eStr} серия`) || t.includes(`серия ${eStr}`);
  });

  if (!episodeObj) {
    episodeObj = episodes[episodeNum - 1] || episodes[0];
  }

  if (episodeObj?.folder && Array.isArray(episodeObj.folder)) {
    const tvshows = episodeObj.folder.find(t => (t.title || '').toLowerCase().includes('tvshows'));
    if (tvshows) return tvshows;
    const novafilm = episodeObj.folder.find(t => (t.title || '').toLowerCase().includes('novafilm'));
    if (novafilm) return novafilm;
    const foxcrime = episodeObj.folder.find(t => (t.title || '').toLowerCase().includes('fox crime'));
    if (foxcrime) return foxcrime;
    const rezka = episodeObj.folder.find(t => (t.title || '').toLowerCase().includes('hdrezka'));
    if (rezka) return rezka;
    return episodeObj.folder[0];
  }

  return episodeObj;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    // Only the four known series: the value is a cache key and picks the page to fetch
    const requested = (searchParams.get('imdb') || '').trim();
    const imdb = Object.hasOwn(REZKA_PAGES, requested) ? requested : 'tt0773262';
    const season = parseInt(searchParams.get('season') || '1', 10) || 1;
    const episode = parseInt(searchParams.get('episode') || '1', 10) || 1;

    let html;
    try {
      html = await loadPlayerHtml(imdb);
    } catch (err) {
      const reason = err instanceof UpstreamError ? err.reason : 'unavailable';
      console.error(`[HDRezka Player] ${reason}: ${err.message}`);
      if (searchParams.get('probe') === '1') {
        return Response.json({ ok: false, reason, message: reasonMessage(reason) }, { headers: { 'Cache-Control': 'no-store' } });
      }
      return unavailableResponse(reason);
    }

    if (searchParams.get('probe') === '1') {
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // 1. Remove Cloudflare Rocket Loader attributes & telemetry scripts
    html = html.replace(/\stype="[a-f0-9]+-text\/javascript"/gi, '');
    html = html.replace(/<script[^>]*rocket-loader\.min\.js[^>]*><\/script>/gi, '');
    html = html.replace(/<script[^>]*temptcdn\.com[^>]*><\/script>/gi, '');
    html = html.replace(/<a\s+href="https:\/\/cinemar\.cc\/cdn-cgi\/content[^>]*><\/a>/gi, '');

    // 2. Ensure NO <base> tag exists and rewrite relative asset links to cinemar.cc
    html = html.replace(/<base[^>]*>/gi, '');
    html = html.replace(/href="\/assets\//g, 'href="https://cinemar.cc/assets/');
    html = html.replace(/src="\/assets\//g, 'src="https://cinemar.cc/assets/');
    html = html.replace(/src="\/flags\//g, 'src="https://cinemar.cc/flags/');
    html = html.replace(/src="\/static\//g, 'src="https://cinemar.cc/static/');
    html = html.replace(/src="\/cdn-cgi\//g, 'src="https://cinemar.cc/cdn-cgi/');

    // 3. Strip ads from Cinemar config & find target episode ID
    let cuid = '';
    let targetItemId = '';
    const cinemarMatch = html.match(/Cinemar\(([\s\S]*?)\)\s*<\/script>/);
    if (cinemarMatch) {
      try {
        const config = JSON.parse(cinemarMatch[1]);
        cuid = config.cuid || '';
        config.preroll = [];
        config.midroll = [];
        config.dp_vast = false;
        config.vastConfig = { resetTime: 18000, prerollCount: 0, midrollCount: 0 };
        config.dp = null;

        if (config.file) {
          const playlist = decodeCinemarFile(config.file);
          if (playlist) {
            const targetItem = findTargetEpisodeItem(playlist, season, episode);
            if (targetItem && targetItem.id) {
              targetItemId = targetItem.id;
            }
          }
        }

        html = html.replace(cinemarMatch[0], `Cinemar(${JSON.stringify(config)})</script>`);
      } catch (e) {
        console.warn('[HDRezka Player] Could not parse Cinemar config JSON:', e.message);
      }
    }

    // 4. Inject XHR/Fetch interceptor, styling, and auto-select episode pre-seed
    const headInjection = `
    <script>
      (function() {
        // Intercept XMLHttpRequest to always route playlist/load and collect/hit to same-origin proxy
        var origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function(method, url, async, user, password) {
          if (typeof url === 'string') {
            if (url.indexOf('playlist/load') !== -1) {
              url = '/api/playlist/load';
            } else if (url.indexOf('collect/hit') !== -1) {
              url = '/api/collect/hit';
            }
          }
          return origOpen.call(this, method, url, async !== false, user, password);
        };

        if (window.fetch) {
          var origFetch = window.fetch;
          window.fetch = function(input, init) {
            if (typeof input === 'string') {
              if (input.indexOf('playlist/load') !== -1) {
                input = '/api/playlist/load';
              } else if (input.indexOf('collect/hit') !== -1) {
                input = '/api/collect/hit';
              }
            }
            return origFetch.call(this, input, init);
          };
        }

        try {
          var cuid = ${JSON.stringify(cuid)};
          var targetId = ${JSON.stringify(targetItemId)};
          if (cuid && targetId) {
            localStorage.setItem('pljsplayfrom_' + location.hostname + cuid, '{' + targetId + '}0');
          }
        } catch(e) {}
      })();
    </script>
    <style>
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
        overflow: hidden !important;
        background: #0a0a0c !important;
      }
      #oframeplayer {
        width: 100% !important;
        height: 100% !important;
        position: absolute !important;
        inset: 0 !important;
      }
    </style>
    `;

    html = html.replace('<head>', `<head>${headInjection}`);

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0'
      }
    });
  } catch (error) {
    console.error('[HDRezka Player] Fatal error:', error);
    return unavailableResponse('unavailable');
  }
}
