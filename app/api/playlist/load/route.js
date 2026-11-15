// app/api/playlist/load/route.js
// Proxies HDRezka / Cinemar playlist data load server-to-server

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.text();
    const res = await fetch('https://cinemar.cc/api/playlist/load', {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        'Referer': 'https://cinemar.cc/',
        'Origin': 'https://cinemar.cc',
        'Content-Type': 'application/json'
      },
      body: body
    });

    const data = await res.text();
    return new Response(data, {
      status: res.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With'
      }
    });
  } catch (err) {
    console.error('[Playlist Load Proxy] Error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With'
    }
  });
}

