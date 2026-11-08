const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const dir = process.argv[2] || path.join(require('os').homedir(), 'Downloads', 'Dexter_TVShows');
const MAX_BYTES = 2000 * 1024 * 1024; // 2000 MB (1.95 GB)

function optimizeDir() {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp4') && !f.includes('_under2gb'));

  console.log(`Checking ${files.length} episodes in ${dir} for Telegram 2GB limit...`);

  for (const f of files) {
    const fullPath = path.join(dir, f);
    const stat = fs.statSync(fullPath);
    const sizeMb = Math.round(stat.size / (1024 * 1024));

    if (stat.size > MAX_BYTES) {
      console.log(`\n⚠️ ${f} is ${sizeMb} MB (over 2000 MB). Compressing to fit under 2 GB...`);

      // 1. Get duration
      const probeCmd = `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${fullPath}"`;
      const duration = parseFloat(execSync(probeCmd).toString().trim());

      // Target size: 1910 MB
      const targetBits = 1910 * 1024 * 1024 * 8;
      const targetVideoKbps = Math.floor((targetBits / duration) / 1000) - 210;

      const outPath = path.join(dir, `${path.basename(f, '.mp4')}_temp2gb.mp4`);

      console.log(`Duration: ${Math.round(duration)}s, target video bitrate: ${targetVideoKbps}k`);
      const cmd = `ffmpeg -y -hwaccel cuda -i "${fullPath}" -c:v h264_nvenc -preset p6 -tune hq -b:v ${targetVideoKbps}k -maxrate ${targetVideoKbps + 300}k -bufsize 9000k -c:a copy "${outPath}"`;
      
      execSync(cmd, { stdio: 'inherit' });

      const newStat = fs.statSync(outPath);
      const newMb = Math.round(newStat.size / (1024 * 1024));
      console.log(`New size: ${newMb} MB`);

      if (newStat.size <= MAX_BYTES) {
        // Replace original
        const bakPath = path.join(dir, `${path.basename(f, '.mp4')}_orig_backup.mp4`);
        if (fs.existsSync(bakPath)) fs.unlinkSync(bakPath);
        fs.renameSync(fullPath, bakPath);
        fs.renameSync(outPath, fullPath);
        console.log(`✓ Successfully replaced ${f} with compressed version (${newMb} MB)! Original backed up as _orig_backup.mp4`);
      } else {
        console.error(`Error: new file is still over 2GB (${newMb} MB)!`);
      }
    } else {
      console.log(`✓ ${f} is ${sizeMb} MB (already fits under 2000 MB).`);
    }
  }

  console.log('\nAll episodes are checked and ready for Telegram upload!');
}

if (require.main === module) {
  optimizeDir();
}
