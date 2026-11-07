'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

function AnalyticsTrackerContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedKey = useRef('');

  useEffect(() => {
    if (!pathname) return;

    const isStaticAsset = /\.(png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|json|webp|txt|xml|mp4)$/i.test(pathname);

    // Skip admin panel, internal APIs, and static assets
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/api') ||
      isStaticAsset
    ) {
      return;
    }

    const currentQuery = searchParams ? searchParams.toString() : '';
    const currentFull = pathname + (currentQuery ? `?${currentQuery}` : '');

    if (lastTrackedKey.current === currentFull) {
      return;
    }
    lastTrackedKey.current = currentFull;

    const sendTrack = () => {
      try {
        const fullTitle = typeof document !== 'undefined' ? document.title : '';
        const cleanTitle = (fullTitle || '')
          .replace(/\s*\|\s*DEXTER FAN.*$/i, '')
          .replace(/^Открыто:\s*/i, '')
          .trim();

        // Where the visitor came from: sent once per browser session
        let ref = '';
        let utm = '';
        try {
          if (!sessionStorage.getItem('dv_src')) {
            sessionStorage.setItem('dv_src', '1');
            ref = document.referrer || '';
            utm = searchParams?.get('utm_source') || '';
          }
        } catch {}

        const payload = JSON.stringify({
          type: 'view',
          url: currentFull,
          title: cleanTitle || 'Декстер (Оригинал)',
          ref,
          utm
        });

        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          const blob = new Blob([payload], { type: 'application/json' });
          navigator.sendBeacon('/api/analytics/track', blob);
        } else {
          fetch('/api/analytics/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
          }).catch(() => {});
        }
      } catch (err) {}
    };

    const timer = setTimeout(sendTrack, 150);
    return () => clearTimeout(timer);
  }, [pathname, searchParams]);

  return null;
}

export default function AnalyticsTracker() {
  return (
    <React.Suspense fallback={null}>
      <AnalyticsTrackerContent />
    </React.Suspense>
  );
}
