import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { recordEvent } from '@/lib/analytics';
import { getClientIp, rateLimit } from '@/lib/rateLimit';
import { isBot } from '@/lib/dashboard';

export const dynamic = 'force-dynamic';

const VID_COOKIE = 'dv_vid';
const SITE_HOST = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://dexterverse.online').hostname; } catch { return 'dexterverse.online'; }
})();

// Keep only the referring domain, never the full URL (search queries, tokens…)
function refDomain(raw) {
  if (!raw) return '';
  try {
    const host = new URL(raw).hostname.replace(/^www\./, '').toLowerCase();
    if (!host || host === SITE_HOST || host === 'localhost') return '';
    return host;
  } catch {
    return '';
  }
}

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    // A real visitor sends a few events a minute; this only stops floods
    if (!rateLimit(`track:${ip}`, 120, 60 * 1000)) {
      return NextResponse.json({ success: false }, { status: 429 });
    }

    // Crawlers, link previews and scripts are not visitors: don't spend storage on them
    const userAgent = request.headers.get('user-agent') || '';
    if (isBot(userAgent)) return NextResponse.json({ success: true, recorded: false });

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const {
      type = 'view',
      url = '/',
      title,
      mediaId = 'dexter',
      mediaType = 'tv',
      server,
      voice,
      season = 1,
      episode = 1,
      ref,
      utm
    } = body;

    // Anonymous first-party visitor id: counts unique visitors correctly even
    // when many people share one IP (mobile networks, Wi-Fi).
    let vid = request.cookies.get(VID_COOKIE)?.value;
    const isNewCookie = !vid || !/^[a-f0-9]{16,40}$/.test(vid);
    if (isNewCookie) vid = crypto.randomBytes(12).toString('hex');

    const result = recordEvent({
      type,
      url: String(url).slice(0, 300),
      title,
      mediaId,
      mediaType,
      server,
      voice,
      season,
      episode,
      ip,
      userAgent,
      vid,
      country: (request.headers.get('cf-ipcountry') || '').toUpperCase(),
      ref: refDomain(ref),
      utm: typeof utm === 'string' ? utm.replace(/[^\w.-]/g, '') : ''
    });

    // Never echo the stored record back: it contains the visitor's IP
    const response = NextResponse.json({ success: true, recorded: !!result?.recorded });
    if (isNewCookie) {
      response.cookies.set(VID_COOKIE, vid, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365
      });
    }
    return response;
  } catch (err) {
    console.error('Analytics track error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
