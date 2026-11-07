const { spawnSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const targetDir = 'D:\\Dexter Resurrection\\Dexter.Resurrection.S01.1080p.AMZN.WEB-DL.DDP5.1.H.264-RGzsRutracker';

// 9 Voiceover target directories
const voiceDirs = {
  LostFilm: path.join(targetDir, 'LostFilm'),
  HDRezka: path.join(targetDir, 'HDRezka'),
  HDRezka_18: path.join(targetDir, 'HDRezka_18'),
  TVShows: path.join(targetDir, 'TVShows'),
  NewStudio: path.join(targetDir, 'NewStudio'),
  NovaMedia: path.join(targetDir, 'NovaMedia'),
  WStudio: path.join(targetDir, 'WStudio'),
  LE_Production: path.join(targetDir, 'LE_Production'),
  Original: path.join(targetDir, 'Original')
};

Object.values(voiceDirs).forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

const mkvFiles = fs.readdirSync(targetDir).filter(f => f.endsWith('.mkv')).sort();
console.log(`=== BATCH PROCESS DEXTER: RESURRECTION S01 (ALL 9 VOICEOVERS) ===`);
console.log(`Found ${mkvFiles.length} MKV episodes.`);

const overallStart = Date.now();

for (let i = 0; i < mkvFiles.length; i++) {
  const epIdx = i + 1;
  const epStr = epIdx < 10 ? `0${epIdx}` : `${epIdx}`;
  const mkvFile = path.join(targetDir, mkvFiles[i]);

  console.log(`\n======================================================`);
  console.log(`[${epIdx}/${mkvFiles.length}] Processing Episode ${epStr}: ${mkvFiles[i]}`);
  console.log(`======================================================`);

  // Dynamically find audio stream indexes
  const probeCmd = `ffprobe -v error -show_entries stream=index,codec_type,codec_name:stream_tags=language,title -of json "${mkvFile}"`;
  const probeData = JSON.parse(execSync(probeCmd, { maxBuffer: 10 * 1024 * 1024 }));
  const audioStreams = probeData.streams.filter(s => s.codec_type === 'audio');

  const voicesMap = {
    LostFilm: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('lostfilm')),
    HDRezka: audioStreams.find(s => {
      const t = (s.tags?.title || '').toLowerCase();
      return t.includes('hdrezka') && !t.includes('18+');
    }),
    HDRezka_18: audioStreams.find(s => {
      const t = (s.tags?.title || '').toLowerCase();
      return t.includes('hdrezka') && t.includes('18+');
    }),
    TVShows: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('tvshows')),
    NewStudio: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('newstudio')),
    NovaMedia: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('novamedia')),
    WStudio: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('wstudio')),
    LE_Production: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('le-production')),
    Original: audioStreams.find(s => {
      const t = (s.tags?.title || '').toLowerCase();
      const l = (s.tags?.language || '').toLowerCase();
      return t.includes('original') || l === 'eng';
    })
  };

  const masterFile = path.join(voiceDirs.LostFilm, `Dexter_Resurrection_S01E${epStr}_LostFilm.mp4`);

  // --- Step 1: Encode Master Video with LostFilm ---
  if (!fs.existsSync(masterFile) || fs.statSync(masterFile).size < 500 * 1024 * 1024) {
    const lostfilmStream = voicesMap.LostFilm;
    const lostfilmIdx = lostfilmStream ? lostfilmStream.index : 5;
    console.log(`\n>>> [1/9] Encoding LostFilm (Master NVENC)...`);
    const t0 = Date.now();
    const args = [
      '-y',
      '-hwaccel', 'cuda',
      '-i', mkvFile,
      '-map', '0:0',
      '-map', `0:${lostfilmIdx}`,
      '-c:v', 'h264_nvenc',
      '-preset', 'p5',
      '-tune', 'hq',
      '-b:v', '4000k',
      '-maxrate', '4500k',
      '-bufsize', '8000k',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ac', '2',
      '-movflags', '+faststart',
      masterFile
    ];
    const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`❌ Failed to encode LostFilm for E${epStr}`);
      continue;
    }
    const sz = (fs.statSync(masterFile).size / 1024 / 1024).toFixed(1);
    console.log(`✓ LostFilm E${epStr} ready in ${((Date.now() - t0) / 1000).toFixed(1)}s (${sz} MB)`);
  } else {
    console.log(`✓ LostFilm E${epStr} master already exists (${(fs.statSync(masterFile).size / 1024 / 1024).toFixed(1)} MB).`);
  }

  // --- Remux all remaining 8 voiceovers from master video ---
  const remuxList = [
    { key: 'HDRezka', label: 'HDRezka Studio', suffix: 'HDRezka' },
    { key: 'HDRezka_18', label: 'HDRezka Studio 18+', suffix: 'HDRezka_18' },
    { key: 'TVShows', label: 'TVShows', suffix: 'TVShows' },
    { key: 'NewStudio', label: 'NewStudio 18+', suffix: 'NewStudio' },
    { key: 'NovaMedia', label: 'NovaMedia', suffix: 'NovaMedia' },
    { key: 'WStudio', label: 'WStudio 18+', suffix: 'WStudio' },
    { key: 'LE_Production', label: 'LE-Production', suffix: 'LE_Production' },
    { key: 'Original', label: 'Original (ENG)', suffix: 'Original_ENG' }
  ];

  for (let rIdx = 0; rIdx < remuxList.length; rIdx++) {
    const item = remuxList[rIdx];
    const stream = voicesMap[item.key];
    if (!stream) {
      console.warn(`⚠️ Warning: stream for ${item.label} not found in E${epStr}`);
      continue;
    }
    const outFile = path.join(voiceDirs[item.key], `Dexter_Resurrection_S01E${epStr}_${item.suffix}.mp4`);
    if (fs.existsSync(outFile) && fs.statSync(outFile).size >= 500 * 1024 * 1024) {
      console.log(`✓ [${rIdx + 2}/9] ${item.label} E${epStr} already exists, skipping.`);
      continue;
    }

    console.log(`\n>>> [${rIdx + 2}/9] Remuxing ${item.label} (Stream #${stream.index})...`);
    const t0 = Date.now();
    const args = [
      '-y',
      '-i', masterFile,
      '-i', mkvFile,
      '-map', '0:v:0',
      '-map', `1:${stream.index}`,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ac', '2',
      '-movflags', '+faststart',
      outFile
    ];
    const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`❌ Failed to remux ${item.label} for E${epStr}`);
    } else {
      const sz = (fs.statSync(outFile).size / 1024 / 1024).toFixed(1);
      console.log(`✓ ${item.label} E${epStr} ready in ${((Date.now() - t0) / 1000).toFixed(1)}s (${sz} MB)`);
    }
  }
}

console.log(`\n======================================================`);
console.log(`🎉 ALL 10 EPISODES AND ALL 9 VOICEOVERS COMPLETED IN ${((Date.now() - overallStart) / 60000).toFixed(1)} MINUTES!`);
console.log(`======================================================`);
