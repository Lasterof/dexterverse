const { spawnSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const targetDir = 'D:\\Dexter Resurrection\\Dexter.Resurrection.S01.1080p.AMZN.WEB-DL.DDP5.1.H.264-RGzsRutracker';
const hdrezkaDir = path.join(targetDir, 'HDRezka');
const lostfilmDir = path.join(targetDir, 'LostFilm');

if (!fs.existsSync(hdrezkaDir)) fs.mkdirSync(hdrezkaDir, { recursive: true });

const mkvFiles = fs.readdirSync(targetDir).filter(f => f.endsWith('.mkv')).sort();

for (let i = 0; i < mkvFiles.length; i++) {
  const epIdx = i + 1;
  const epStr = epIdx < 10 ? `0${epIdx}` : `${epIdx}`;
  const outFile = path.join(hdrezkaDir, `Dexter_Resurrection_S01E${epStr}_HDRezka.mp4`);

  if (fs.existsSync(outFile) && fs.statSync(outFile).size >= 500 * 1024 * 1024) {
    console.log(`✓ HDRezka E${epStr} already exists (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(1)} MB), skipping.`);
    continue;
  }

  const mkvFile = path.join(targetDir, mkvFiles[i]);
  const masterFile = path.join(lostfilmDir, `Dexter_Resurrection_S01E${epStr}_LostFilm.mp4`);

  if (!fs.existsSync(masterFile)) {
    console.error(`❌ Master file ${masterFile} not found!`);
    continue;
  }

  // Find HDRezka audio stream
  const probeCmd = `ffprobe -v error -show_entries stream=index,codec_type,codec_name:stream_tags=language,title -of json "${mkvFile}"`;
  const probeData = JSON.parse(execSync(probeCmd, { maxBuffer: 10 * 1024 * 1024 }));
  const audioStreams = probeData.streams.filter(s => s.codec_type === 'audio');
  const hdrezkaStream = audioStreams.find(s => {
    const t = (s.tags?.title || '').toLowerCase();
    return t.includes('hdrezka') && !t.includes('18+');
  });

  if (!hdrezkaStream) {
    console.warn(`⚠️ HDRezka stream not found in ${mkvFiles[i]}`);
    continue;
  }

  console.log(`\n>>> Remuxing HDRezka E${epStr} (Audio #${hdrezkaStream.index})...`);
  const t0 = Date.now();
  const args = [
    '-y',
    '-i', masterFile,
    '-i', mkvFile,
    '-map', '0:v:0',
    '-map', `1:${hdrezkaStream.index}`,
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ac', '2',
    '-movflags', '+faststart',
    outFile
  ];

  const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (res.status === 0 && fs.existsSync(outFile) && fs.statSync(outFile).size >= 500 * 1024 * 1024) {
    console.log(`✓ HDRezka E${epStr} done in ${((Date.now() - t0) / 1000).toFixed(1)}s (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(1)} MB)`);
  } else {
    console.error(`❌ Failed to remux HDRezka E${epStr}`);
  }
}

console.log('\n🎉 ALL HDRezka EPISODES CHECKED AND READY!');
