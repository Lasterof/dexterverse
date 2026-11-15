// app/api/player/hdrezka/route.js
// Proxies and cleans HDRezka / Cinemar player for Dexter series

export const dynamic = 'force-dynamic';

const REZKA_PAGES = {
  'tt0773262': 'https://lv.hdrezka.inc/serialy/6979-dekster.html',
  'tt14164730': 'https://lv.hdrezka.inc/serialy/54895-dekster-novaja-krov.html',
  'tt32252772': 'https://lv.hdrezka.inc/serialy/106344-dekster-pervorodnyj-greh.html',
  'tt33043892': 'https://lv.hdrezka.inc/serialy/106700-dekster-voskreshenie.html'
};

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

// Global cache across requests
const cache = new Map();

async function getIframeUrl(imdb) {
  const cached = cache.get(imdb);
  if (cached && Date.now() < cached.expires) {
    return cached.url;
  }

  const pageUrl = REZKA_PAGES[imdb] || REZKA_PAGES['tt0773262'];
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': USER_AGENT }
  });

  if (!res.ok) {
    throw new Error(`HDRezka page returned ${res.status}`);
  }

  const html = await res.text();
  const match = html.match(/<iframe[^>]*data-src=["']([^"']+)["']/i) || html.match(/<iframe[^>]*src=["']([^"']+)["']/i);
  if (!match) {
    throw new Error('HDRezka iframe not found');
  }

  const iframeUrl = match[1];
  cache.set(imdb, {
    url: iframeUrl,
    expires: Date.now() + 30 * 60 * 1000 // 30 minutes
  });

  return iframeUrl;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const imdb = (searchParams.get('imdb') || 'tt0773262').trim();
    const season = parseInt(searchParams.get('season') || '1', 10) || 1;
    const episode = parseInt(searchParams.get('episode') || '1', 10) || 1;

    let iframeUrl;
    try {
      iframeUrl = await getIframeUrl(imdb);
    } catch (err) {
      console.error('[HDRezka Player] Error fetching iframe URL:', err.message);
      return new Response(`
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"><style>body{background:#0a0a0c;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;}</style></head>
        <body><div style="text-align:center;"><h2>Плеер HDRezka временно недоступен</h2><p>Пожалуйста, переключитесь на Плеер 1 или Плеер 2.</p></div></body>
        </html>
      `, {
        status: 502,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }

    const cinemarRes = await fetch(iframeUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Referer': 'https://lv.hdrezka.inc/'
      }
    });

    if (!cinemarRes.ok) {
      throw new Error(`Cinemar returned ${cinemarRes.status}`);
    }

    let html = await cinemarRes.text();

    // 1. Remove Cloudflare Rocket Loader attributes & telemetry scripts
    html = html.replace(/\stype="[a-f0-9]+-text\/javascript"/gi, '');
    html = html.replace(/<script[^>]*rocket-loader\.min\.js[^>]*><\/script>/gi, '');
    html = html.replace(/<script[^>]*temptcdn\.com[^>]*><\/script>/gi, '');
    html = html.replace(/<a\s+href="https:\/\/cinemar\.cc\/cdn-cgi\/content[^>]*><\/a>/gi, '');

    // 2. Do NOT add <base href>, make sure all relative asset links point to cinemar.cc
    // This allows /api/playlist/load to route to our own domain (/api/playlist/load) without CORS issues!
    html = html.replace(/<base[^>]*>/gi, '');
    html = html.replace(/href="\/assets\//g, 'href="https://cinemar.cc/assets/');
    html = html.replace(/src="\/assets\//g, 'src="https://cinemar.cc/assets/');
    html = html.replace(/src="\/flags\//g, 'src="https://cinemar.cc/flags/');
    html = html.replace(/src="\/static\//g, 'src="https://cinemar.cc/static/');
    html = html.replace(/src="\/cdn-cgi\//g, 'src="https://cinemar.cc/cdn-cgi/');

    // 3. Strip ads from Cinemar config while keeping valid vastConfig object so script does not crash on resetTime
    let cuid = '';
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
        html = html.replace(cinemarMatch[0], `Cinemar(${JSON.stringify(config)})</script>`);
      } catch (e) {
        console.warn('[HDRezka Player] Could not parse Cinemar config JSON:', e.message);
      }
    }

    // 4. Inject clean styling and auto-select episode
    const targetEpId = `s${String(season).padStart(2, '0')}e${String(episode).padStart(2, '0')}`;
    const injection = `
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
    <script>
      try {
        var cuid = ${JSON.stringify(cuid)};
        var targetEp = ${JSON.stringify(targetEpId)};
        if (cuid && targetEp) {
          localStorage.setItem('pljsplayfrom_' + location.hostname + cuid, '{' + targetEp + '}0');
        }
      } catch(e) {}
    </script>
    `;

    html = html.replace('</head>', `${injection}</head>`);

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (error) {
    console.error('[HDRezka Player] Fatal error:', error);
    return new Response(`
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><style>body{background:#0a0a0c;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;}</style></head>
      <body><div style="text-align:center;"><h2>Ошибка загрузки плеера HDRezka</h2><p>Пожалуйста, переключитесь на Плеер 1 или Плеер 2.</p></div></body>
      </html>
    `, {
      status: 500,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
}
