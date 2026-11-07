const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const src = 'C:/Users/sultr/.gemini/antigravity/brain/604420fe-b432-4332-a840-ba634818defc/.user_uploaded/media_1794013181904_0290516a.jpg';

const files = [
  { out: 'public/dexter-avatar.png', size: 512 },
  { out: 'app/icon.png', size: 512 },
  { out: 'app/apple-icon.png', size: 180 },
  { out: 'public/apple-touch-icon.png', size: 180 },
  { out: 'public/favicon-512x512.png', size: 512 },
  { out: 'public/favicon-192x192.png', size: 192 },
  { out: 'public/favicon-144x144.png', size: 144 },
  { out: 'public/favicon-96x96.png', size: 96 },
  { out: 'public/favicon-48x48.png', size: 48 },
  { out: 'public/favicon.ico', size: 48 }
];

for (const f of files) {
  const dir = path.dirname(f.out);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const cmd = `ffmpeg -y -i "${src}" -vf "crop=529:529:25:0,scale=${f.size}:${f.size}" "${f.out}"`;
  execSync(cmd, { stdio: 'inherit' });
  console.log('Created:', f.out);
}

// 1200x630 OG image
execSync(`ffmpeg -y -i "${src}" -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630" public/dexter-avatar-og.jpg`, { stdio: 'inherit' });
console.log('Created: public/dexter-avatar-og.jpg');
