'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef('');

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

    const currentFull = pathname + (typeof window !== 'undefined' ? window.location.search : '');

    if (lastTrackedPath.current === currentFull) {
      return;
    }
    lastTrackedPath.current = currentFull;

    const sendTrack = () => {
      try {
        const fullTitle = typeof document !== 'undefined' ? document.title : '';
        const cleanTitle = (fullTitle || '')
          .replace(/\s*\|\s*DEXTER FAN.*$/i, '')
          .replace(/^Открыто:\s*/i, '')
          .trim();

        const payload = JSON.stringify({
          type: 'view',
          url: currentFull,
          title: cleanTitle || 'Декстер (Оригинал)'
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
  }, [pathname]);

  return null;
}
