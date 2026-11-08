const { spawnSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const targetDir = 'D:\\Dexter New Blood (1080p WEB-DL)';

const voiceDirs = {
  LostFilm: path.join(targetDir, 'LostFilm'),
  HDRezka: path.join(targetDir, 'HDRezka'),
  HDRezka_18: path.join(targetDir, 'HDRezka_18'),
  TVShows: path.join(targetDir, 'TVShows'),
  NewStudio: path.join(targetDir, 'NewStudio'),
  NovaMedia: path.join(targetDir, 'NovaMedia'),
  Jaskier: path.join(targetDir, 'Jaskier'),
  Original: path.join(targetDir, 'Original'),
  Subtitles: path.join(targetDir, 'Subtitles')
};

// Create folders
Object.entries(voiceDirs).forEach(([k, d]) => {
  if (!fs.existsSync(d)) {
    fs.mkdirSync(d, { recursive: true });
    console.log(`Created folder: ${k} -> ${d}`);
  }
});

const mkvFiles = fs.readdirSync(targetDir).filter(f => f.toLowerCase().endsWith('.mkv')).sort();
console.log(`\n=== BATCH PROCESS DEXTER: NEW BLOOD S01 (ALL 8 VOICEOVERS + SUBTITLES) ===`);
console.log(`Found ${mkvFiles.length} MKV episodes in ${targetDir}`);

const overallStart = Date.now();

for (let i = 0; i < mkvFiles.length; i++) {
  const mkvFileName = mkvFiles[i];
  const mkvFile = path.join(targetDir, mkvFileName);

  const match = mkvFileName.match(/s01e(\d+)/i);
  const epIdx = match ? parseInt(match[1], 10) : i + 1;
  const epStr = epIdx < 10 ? `0${epIdx}` : `${epIdx}`;

  console.log(`\n======================================================`);
  console.log(`[${i + 1}/${mkvFiles.length}] Processing Episode S01E${epStr}: ${mkvFileName}`);
  console.log(`======================================================`);

  // Probe streams dynamically
  const probeCmd = `ffprobe -v error -show_entries stream=index,codec_type,codec_name:stream_tags=language,title -of json "${mkvFile}"`;
  const probeData = JSON.parse(execSync(probeCmd, { maxBuffer: 10 * 1024 * 1024 }).toString());
  const audioStreams = probeData.streams.filter(s => s.codec_type === 'audio');
  const subStreams = probeData.streams.filter(s => s.codec_type === 'subtitle');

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
    NovaMedia: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('nova')),
    Jaskier: audioStreams.find(s => (s.tags?.title || '').toLowerCase().includes('jaskier')),
    Original: audioStreams.find(s => {
      const t = (s.tags?.title || '').toLowerCase();
      const l = (s.tags?.language || '').toLowerCase();
      return t.includes('orig') || l === 'eng';
    })
  };

  // --- Step 1: Subtitles extraction ---
  console.log(`\n>>> Extracting Subtitles...`);
  subStreams.forEach(sub => {
    const title = (sub.tags?.title || '').toLowerCase();
    const lang = (sub.tags?.language || '').toLowerCase();
    let subTag = `Sub_${sub.index}`;
    if (title.includes('forced')) subTag = 'Russian_Forced';
    else if (title.includes('novamedia') || (lang === 'rus' && !title.includes('forced'))) subTag = 'Russian_Novamedia';
    else if (title.includes('sdh')) subTag = 'English_SDH';
    else if (title.includes('english') || lang === 'eng') subTag = 'English';

    const vttOut = path.join(voiceDirs.Subtitles, `Dexter_New_Blood_S01E${epStr}_${subTag}.vtt`);
    const srtOut = path.join(voiceDirs.Subtitles, `Dexter_New_Blood_S01E${epStr}_${subTag}.srt`);

    if (!fs.existsSync(vttOut) || fs.statSync(vttOut).size < 100) {
      spawnSync('ffmpeg', ['-y', '-i', mkvFile, '-map', `0:${sub.index}`, vttOut]);
    }
    if (!fs.existsSync(srtOut) || fs.statSync(srtOut).size < 100) {
      spawnSync('ffmpeg', ['-y', '-i', mkvFile, '-map', `0:${sub.index}`, srtOut]);
    }

    if (subTag === 'English') {
      const origVtt = path.join(voiceDirs.Original, `Dexter_New_Blood_S01E${epStr}_Original.vtt`);
      const origSrt = path.join(voiceDirs.Original, `Dexter_New_Blood_S01E${epStr}_Original.srt`);
      if (fs.existsSync(vttOut)) fs.copyFileSync(vttOut, origVtt);
      if (fs.existsSync(srtOut)) fs.copyFileSync(srtOut, origSrt);
    }
  });
  console.log(`✓ Subtitles extracted for E${epStr}`);

  // --- Step 2: Encode Master Video with LostFilm ---
  const masterFile = path.join(voiceDirs.LostFilm, `Dexter_New_Blood_S01E${epStr}_LostFilm.mp4`);
  const lostfilmStream = voicesMap.LostFilm || audioStreams[0];

  if (!fs.existsSync(masterFile) || fs.statSync(masterFile).size < 300 * 1024 * 1024) {
    console.log(`\n>>> [1/8] Encoding Master NVENC 1080p (LostFilm, Stream #${lostfilmStream.index})...`);
    const t0 = Date.now();
    const args = [
      '-y',
      '-hwaccel', 'cuda',
      '-i', mkvFile,
      '-map', '0:v:0',
      '-map', `0:${lostfilmStream.index}`,
      '-c:v', 'h264_nvenc',
      '-preset', 'p5',
      '-tune', 'hq',
      '-b:v', '2600k',
      '-maxrate', '3200k',
      '-bufsize', '6000k',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ac', '2',
      '-movflags', '+faststart',
      masterFile
    ];

    const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`❌ Failed to encode master video for E${epStr}`);
      continue;
    }
    const sz = (fs.statSync(masterFile).size / 1024 / 1024).toFixed(1);
    console.log(`✓ Master LostFilm E${epStr} ready in ${((Date.now() - t0) / 1000).toFixed(1)}s (${sz} MB)`);
  } else {
    console.log(`✓ Master LostFilm E${epStr} already exists (${(fs.statSync(masterFile).size / 1024 / 1024).toFixed(1)} MB).`);
  }

  // --- Step 3: Remux other 7 voiceovers using master video stream ---
  const remuxList = [
    { key: 'HDRezka', label: 'HDRezka Studio', suffix: 'HDRezka' },
    { key: 'HDRezka_18', label: 'HDRezka Studio 18+', suffix: 'HDRezka_18' },
    { key: 'TVShows', label: 'TVShows', suffix: 'TVShows' },
    { key: 'NewStudio', label: 'NewStudio', suffix: 'NewStudio' },
    { key: 'NovaMedia', label: 'NovaMedia', suffix: 'NovaMedia' },
    { key: 'Jaskier', label: 'Jaskier', suffix: 'Jaskier' },
    { key: 'Original', label: 'Original (ENG)', suffix: 'Original' }
  ];

  for (let rIdx = 0; rIdx < remuxList.length; rIdx++) {
    const item = remuxList[rIdx];
    const stream = voicesMap[item.key];
    if (!stream) {
      console.warn(`⚠️ Warning: stream for ${item.label} not found in E${epStr}`);
      continue;
    }

    const outFile = path.join(voiceDirs[item.key], `Dexter_New_Blood_S01E${epStr}_${item.suffix}.mp4`);
    if (fs.existsSync(outFile) && fs.statSync(outFile).size >= 300 * 1024 * 1024) {
      console.log(`✓ [${rIdx + 2}/8] ${item.label} E${epStr} already exists (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(1)} MB), skipping.`);
      continue;
    }

    console.log(`\n>>> [${rIdx + 2}/8] Remuxing ${item.label} (Audio Stream #${stream.index})...`);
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

  // Episode summary
  console.log(`\n🎉 Episode S01E${epStr} completed! Elapsed so far: ${((Date.now() - overallStart) / 1000 / 60).toFixed(1)} mins`);
}

console.log(`\n======================================================`);
console.log(`🏁 ALL 10 EPISODES PROCESSED IN ${((Date.now() - overallStart) / 1000 / 60).toFixed(1)} MINS!`);
console.log(`======================================================`);
