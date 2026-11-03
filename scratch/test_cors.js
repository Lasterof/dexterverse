import fs from 'fs';

async function testCors() {
  const res = await fetch('https://api.delivembd.ws/embed/imdb/tt0773262?season=1&episode=1');
  const text = await res.text();
  const match = text.match(/(https:\/\/[^"']+\/master\.m3u8\?[^"']+)/);
  if (match) {
    const url = match[1];
    const getRes = await fetch(url, {
      headers: {
        'Origin': 'http://localhost:3005',
        'Referer': 'https://api.delivembd.ws/'
      }
    });
    console.log('GET status:', getRes.status);
    console.log('CORS Allow Origin:', getRes.headers.get('access-control-allow-origin'));
  }
}
testCors().catch(console.error);
