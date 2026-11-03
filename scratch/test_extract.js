import fs from 'fs';

async function extractStream(imdb = 'tt0773262', season = 1, episode = 1) {
  const url = `https://api.delivembd.ws/embed/imdb/${encodeURIComponent(imdb)}?season=${season}&episode=${episode}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const text = await res.text();
  
  // Extract makePlayer options
  const idx = text.indexOf('makePlayer({');
  if (idx === -1) return null;
  const sub = text.substring(idx);
  const end = sub.indexOf('</script>');
  const code = sub.substring(0, end);
  
  let captured = null;
  const fakeMakePlayer = (opts) => { captured = opts; };
  try {
    eval('const makePlayer = ' + fakeMakePlayer.toString() + ';\n' + code);
  } catch(e) {
    console.error('Eval error:', e.message);
  }

  if (!captured || !captured.playlist || !captured.playlist.seasons) return null;

  const s = captured.playlist.seasons.find(item => Number(item.season) === Number(season));
  if (!s || !s.episodes) return null;

  const ep = s.episodes.find(item => String(item.episode) === String(episode)) || s.episodes[0];
  if (!ep) return null;

  return {
    hls: ep.hls,
    audio: ep.audio,
    cc: ep.cc,
    duration: ep.duration,
    title: ep.title
  };
}

extractStream('tt0773262', 1, 1).then(data => {
  console.log('Extracted stream S1E1:', JSON.stringify(data, null, 2));
}).catch(console.error);
