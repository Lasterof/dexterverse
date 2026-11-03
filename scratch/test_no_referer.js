import fs from 'fs';

async function testNoReferer() {
  const res = await fetch('https://api.delivembd.ws/embed/imdb/tt0773262?season=1&episode=1');
  const text = await res.text();
  const m = text.match(/(https:\/\/[^"']+\/master\.m3u8\?[^"']+)/);
  const masterUrl = m[1];
  const mRes = await fetch(masterUrl, { headers: { 'Referer': 'https://api.delivembd.ws/' } });
  const mText = await mRes.text();
  const subM = mText.match(/(https:\/\/[^"'\s\n]+\/index-v1\.m3u8\?[^"'\s\n]+)/);
  const subUrl = subM[1];
  const sRes = await fetch(subUrl, { headers: { 'Referer': 'https://api.delivembd.ws/' } });
  const sText = await sRes.text();
  const tsM = sText.match(/(seg-1-v1\.ts\?[^\s\n]+)/);
  const base = subUrl.substring(0, subUrl.lastIndexOf('/') + 1);
  const fullTs = base + tsM[1];

  const tsNoRef = await fetch(fullTs);
  console.log('No Referer TS status:', tsNoRef.status);
}
testNoReferer().catch(console.error);
