const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const srcMkv = 'D:\\Dexter Resurrection\\Dexter.Resurrection.S02E01.1080p.WEB-DL.RGzsRutracker.mkv';
const dirStudio = 'D:\\Dexter Resurrection\\hdrip_studio';
const dirOriginal = 'D:\\Dexter Resurrection\\original';

const outStudio = path.join(dirStudio, 'Dexter_Resurrection_S02E01_HDRezka_Studio.mp4');
const outOriginal = path.join(dirOriginal, 'Dexter_Resurrection_S02E01_Original_ENG.mp4');

console.log('1. Encoding HDRezka Studio Russian 1080p MP4 under 2GB...');
// Stream 0:0 = Video, Stream 0:1 = HDRezka Studio AAC
const cmdStudio = `ffmpeg -y -hwaccel cuda -i "${srcMkv}" -map 0:0 -map 0:1 -c:v h264_nvenc -preset p6 -tune hq -b:v 4800k -maxrate 5100k -bufsize 10000k -c:a aac -b:a 192k "${outStudio}"`;
execSync(cmdStudio, { stdio: 'inherit' });
console.log('✓ Finished Studio MP4:', outStudio);

console.log('2. Encoding Original English 1080p MP4 under 2GB...');
// Stream 0:0 = Video, Stream 0:2 = Original English EAC3 -> convert to AAC
const cmdOriginal = `ffmpeg -y -hwaccel cuda -i "${srcMkv}" -map 0:0 -map 0:2 -c:v h264_nvenc -preset p6 -tune hq -b:v 4800k -maxrate 5100k -bufsize 10000k -c:a aac -b:a 192k "${outOriginal}"`;
execSync(cmdOriginal, { stdio: 'inherit' });
console.log('✓ Finished Original MP4:', outOriginal);

console.log('ALL DONE!');
