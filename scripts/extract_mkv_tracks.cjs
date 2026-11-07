const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const targetDir = 'D:\\Dexter Resurrection';
const outStudio = path.join(targetDir, 'hdrip_studio');
const outOriginal = path.join(targetDir, 'original');
const outSubtitles = path.join(targetDir, 'subtitles');

[outStudio, outOriginal, outSubtitles].forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

function processMkv(mkvPath) {
  console.log(`\n==================================================`);
  console.log(`Processing: ${mkvPath}`);
  console.log(`==================================================`);

  const baseName = path.basename(mkvPath, path.extname(mkvPath));

  // 1. Probe streams
  const probeCmd = `ffprobe -v error -show_entries stream=index,codec_type,codec_name:stream_tags=language,title -of json "${mkvPath}"`;
  const probeJson = JSON.parse(execSync(probeCmd).toString());
  const streams = probeJson.streams || [];

  const videoStream = streams.find(s => s.codec_type === 'video');
  const audioStreams = streams.filter(s => s.codec_type === 'audio');
  const subStreams = streams.filter(s => s.codec_type === 'subtitle');

  console.log(`Found Video: ${videoStream ? videoStream.codec_name : 'none'}`);
  console.log(`Found ${audioStreams.length} Audio streams:`, audioStreams.map(a => `${a.index}: ${a.tags?.language || ''} (${a.tags?.title || a.codec_name})`));
  console.log(`Found ${subStreams.length} Subtitle streams:`, subStreams.map(s => `${s.index}: ${s.tags?.language || ''} (${s.tags?.title || s.codec_name})`));

  // Determine Russian audio (usually first track or title contains Rus/Studio/Dub)
  let rusAudio = audioStreams.find(a => {
    const t = `${a.tags?.language || ''} ${a.tags?.title || ''}`.toLowerCase();
    return t.includes('rus') || t.includes('рус') || t.includes('studio') || t.includes('дубляж');
  }) || audioStreams[0];

  // Determine Original/English audio
  let engAudio = audioStreams.find(a => {
    const t = `${a.tags?.language || ''} ${a.tags?.title || ''}`.toLowerCase();
    return t.includes('eng') || t.includes('orig') || t.includes('англ');
  }) || (audioStreams.length > 1 ? audioStreams[1] : null);

  // Determine Subtitle track
  let subTrack = subStreams.find(s => {
    const t = `${s.tags?.language || ''} ${s.tags?.title || ''}`.toLowerCase();
    return t.includes('rus') || t.includes('рус');
  }) || subStreams[0];

  // 1. Extract Studio/Russian MP4
  if (rusAudio) {
    const studioMp4 = path.join(outStudio, `${baseName}_Studio.mp4`);
    console.log(`\n>>> 1. Creating Russian Studio MP4: ${studioMp4}`);
    const cmdStudio = `ffmpeg -y -i "${mkvPath}" -map 0:${videoStream.index} -map 0:${rusAudio.index} -c:v copy -c:a aac -b:a 192k "${studioMp4}"`;
    execSync(cmdStudio, { stdio: 'inherit' });
    console.log(`✓ Saved Studio MP4: ${studioMp4}`);
  }

  // 2. Extract Original English MP4
  if (engAudio) {
    const origMp4 = path.join(outOriginal, `${baseName}_Original.mp4`);
    console.log(`\n>>> 2. Creating Original English MP4: ${origMp4}`);
    const cmdOrig = `ffmpeg -y -i "${mkvPath}" -map 0:${videoStream.index} -map 0:${engAudio.index} -c:v copy -c:a aac -b:a 192k "${origMp4}"`;
    execSync(cmdOrig, { stdio: 'inherit' });
    console.log(`✓ Saved Original MP4: ${origMp4}`);
  }

  // 3. Extract Subtitles .vtt
  if (subTrack) {
    const subVtt = path.join(outSubtitles, `${baseName}_Subtitles.vtt`);
    console.log(`\n>>> 3. Extracting WebVTT Subtitles: ${subVtt}`);
    const cmdSub = `ffmpeg -y -i "${mkvPath}" -map 0:${subTrack.index} "${subVtt}"`;
    execSync(cmdSub, { stdio: 'inherit' });
    console.log(`✓ Saved Subtitles: ${subVtt}`);
  }

  console.log(`\n🎉 Extraction finished for: ${baseName}\n`);
}

// Find any MKV files in targetDir or its subdirectories
function scanAndRun() {
  const allFiles = fs.readdirSync(targetDir);
  const mkvFiles = allFiles.filter(f => f.toLowerCase().endsWith('.mkv')).map(f => path.join(targetDir, f));

  if (mkvFiles.length === 0) {
    console.log(`No .mkv files found directly in "${targetDir}".`);
    console.log(`Drop your .mkv file into "${targetDir}" and run this script to automatically split it into hdrip_studio, original, and subtitles!`);
    return;
  }

  mkvFiles.forEach(processMkv);
}

scanAndRun();
