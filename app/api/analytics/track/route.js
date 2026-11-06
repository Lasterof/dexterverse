import { NextResponse } from 'next/server';
import { recordEvent } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    let body = {};
    try {
      body = await request.json();
    } catch {
      const text = await request.text().catch(() => '');
      try {
        body = JSON.parse(text);
      } catch {
        body = {};
      }
    }

    const { 
      type = 'view', 
      url = '/', 
      title, 
      mediaId = 'dexter', 
      mediaType = 'tv', 
      server, 
      season = 1, 
      episode = 1 
    } = body;

    const forwardedFor = request.headers.get('x-forwarded-for');
    const realIp = request.headers.get('x-real-ip');
    const cfConnectingIp = request.headers.get('cf-connecting-ip');
    const ip = (cfConnectingIp || realIp || (forwardedFor ? forwardedFor.split(',')[0] : null) || '127.0.0.1').trim();

    const userAgent = request.headers.get('user-agent') || '';

    const result = recordEvent({
      type,
      url,
      title,
      mediaId,
      mediaType,
      server,
      season,
      episode,
      ip,
      userAgent
    });

    // Never echo the stored record back: it contains the visitor's IP
    return NextResponse.json({ success: true, recorded: !!result?.recorded });
  } catch (err) {
    console.error('Analytics track error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
