import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('name') || '';
    
    if (!filename) {
      return new Response('Missing filename', { status: 400 });
    }

    // Sanitize filename to prevent directory traversal
    const safeName = path.basename(filename);
    
    // Check candidate directories (public folder, VPS data directory, local downloads)
    const candidateDirs = [
      path.resolve(process.cwd(), 'public', 'videos'),
      '/var/www/dexterverse_data/videos',
      path.join(process.env.USERPROFILE || 'C:\\Users\\sultr', 'Downloads', 'Dexter_TVShows')
    ];

    let filePath = null;
    for (const dir of candidateDirs) {
      const p = path.resolve(dir, safeName);
      if (fs.existsSync(p)) {
        filePath = p;
        break;
      }
    }

    if (!filePath) {
      return new Response('Video file not found: ' + safeName, { status: 404 });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = request.headers.get('range');

    if (range) {
      // HTTP 206 Partial Content for video seeking
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = end - start + 1;

      const nodeStream = fs.createReadStream(filePath, { start, end });
      const webStream = Readable.toWeb(nodeStream);

      return new Response(webStream, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunksize),
          'Content-Type': 'video/mp4'
        }
      });
    }

    // Full video file stream
    const nodeStream = fs.createReadStream(filePath);
    const webStream = Readable.toWeb(nodeStream);

    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Length': String(fileSize),
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes'
      }
    });
  } catch (err) {
    return new Response('Error streaming video: ' + err.message, { status: 500 });
  }
}
