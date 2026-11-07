const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const srcMkv = 'D:\\Dexter Resurrection\\dexter.resurrection.s02e02.1080p.web.h264-cakes[EZTVx.to].mkv';
const outDir = 'D:\\Dexter Resurrection\\original';
const outMp4 = path.join(outDir, 'Dexter_Resurrection_S02E02_Original_ENG.mp4');

console.log('Source:', srcMkv);
console.log('Output:', outMp4);

const args = [
  '-y',
  '-hwaccel', 'cuda',
  '-i', srcMkv,
  '-map', '0:0',
  '-map', '0:1',
  '-c:v', 'h264_nvenc',
  '-preset', 'p6',
  '-tune', 'hq',
  '-b:v', '4100k',
  '-maxrate', '4500k',
  '-bufsize', '8000k',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-movflags', '+faststart',
  outMp4
];

console.log('Starting ffmpeg NVENC encode...');
const ff = spawn('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });

ff.on('close', (code) => {
  if (code === 0) {
    const stat = fs.statSync(outMp4);
    console.log(`\n✓ SUCCESS! Output size: ${(stat.size / (1024*1024)).toFixed(2)} MB`);
  } else {
    console.error(`\n❌ Failed with code ${code}`);
  }
});
