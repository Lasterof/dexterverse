const fs = require('fs');
const buf = fs.readFileSync('public/favicon.ico');
const count = buf.readUInt16LE(4);
console.log('Icon count in favicon.ico:', count);
for (let i = 0; i < count; i++) {
  const offset = 6 + i * 16;
  const w = buf.readUInt8(offset) || 256;
  const h = buf.readUInt8(offset + 1) || 256;
  const bpp = buf.readUInt16LE(offset + 6);
  const size = buf.readUInt32LE(offset + 8);
  console.log(`  Icon ${i + 1}: ${w}x${h}, ${bpp} bpp, size: ${size} bytes`);
}
