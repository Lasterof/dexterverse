import fs from 'fs';

async function testAllSegmentsCors() {
  const streamRes = await fetch('http://localhost:3005/api/stream?imdb=tt0773262&season=1&episode=1&voice=tvshows');
  const streamData = await streamRes.json();
  console.log('Stream data HLS:', streamData.hls);

  // Fetch master playlist
  const masterRes = await fetch(streamData.hls, {
    headers: {
      'Origin': 'http://localhost:3005',
      'Referer': 'https://api.delivembd.ws/'
    }
  });
  console.log('Master status:', masterRes.status);
  const masterText = await masterRes.text();
  console.log('Master snippet:\n', masterText.slice(0, 600));

  // Find sub-playlist (e.g. index-v1.m3u8)
  const subMatch = masterText.match(/(https:\/\/[^"'\s\n]+\/index-v1\.m3u8\?[^"'\s\n]+)/);
  if (subMatch) {
    const subUrl = subMatch[1];
    console.log('\nSub-playlist URL:', subUrl);
    const subRes = await fetch(subUrl, {
      headers: {
        'Origin': 'http://localhost:3005',
        'Referer': 'https://api.delivembd.ws/'
      }
    });
    console.log('Sub-playlist status:', subRes.status);
    console.log('Sub-playlist CORS:', subRes.headers.get('access-control-allow-origin'));
    const subText = await subRes.text();
    console.log('Sub-playlist snippet:\n', subText.slice(0, 400));

    // Find first .ts chunk
    const tsMatch = subText.match(/(https:\/\/[^"'\s\n]+\.ts\?[^"'\s\n]+)/);
    if (tsMatch) {
      const tsUrl = tsMatch[1];
      console.log('\nTS chunk URL:', tsUrl);
      const tsRes = await fetch(tsUrl, {
        headers: {
          'Origin': 'http://localhost:3005',
          'Referer': 'https://api.delivembd.ws/'
        }
      });
      console.log('TS chunk status:', tsRes.status);
      console.log('TS chunk CORS:', tsRes.headers.get('access-control-allow-origin'));
    }
  }
}

testAllSegmentsCors().catch(console.error);
