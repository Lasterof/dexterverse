import fs from 'fs';
import path from 'path';

async function download() {
  const vendorDir = path.resolve('public', 'vendor');
  if (!fs.existsSync(vendorDir)) {
    fs.mkdirSync(vendorDir, { recursive: true });
  }

  console.log('Downloading artplayer.js...');
  const res1 = await fetch('https://cdn.jsdelivr.net/npm/artplayer/dist/artplayer.js');
  const text1 = await res1.text();
  fs.writeFileSync(path.join(vendorDir, 'artplayer.js'), text1, 'utf8');
  console.log('Saved artplayer.js, size:', text1.length);

  console.log('Downloading hls.min.js...');
  const res2 = await fetch('https://cdn.jsdelivr.net/npm/hls.js@latest/dist/hls.min.js');
  const text2 = await res2.text();
  fs.writeFileSync(path.join(vendorDir, 'hls.min.js'), text2, 'utf8');
  console.log('Saved hls.min.js, size:', text2.length);
}

download().catch(console.error);
