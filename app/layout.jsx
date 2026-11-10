import './globals.css';
import { Suspense } from 'react';
import Script from 'next/script';
import { Inter, Cinzel, Sofia_Sans_Extra_Condensed } from 'next/font/google';
import { AuthProvider } from '@/components/AuthContext';
import AuthModal from '@/components/AuthModal';
import AnalyticsTracker from '@/components/AnalyticsTracker';

// Self-hosted by next/font: no render-blocking request chain to Google Fonts.
const inter = Inter({ subsets: ['latin', 'cyrillic'], weight: ['300', '400', '500', '600', '700', '800', '900'], variable: '--font-inter', display: 'swap' });
const cinzel = Cinzel({ subsets: ['latin'], weight: ['700', '900'], variable: '--font-cinzel', display: 'swap', preload: false });

const display = Sofia_Sans_Extra_Condensed({ subsets: ['latin', 'cyrillic'], weight: ['800'], variable: '--font-display', display: 'swap' });

export const metadata = {
  metadataBase: new URL('https://dexterverse.online'),
  referrer: 'no-referrer',
  title: {
    default: 'Dexter смотреть без рекламы в озвучке TVShows',
    template: '%s | Dexter смотреть без рекламы'
  },
  description: 'Смотрите все сезоны и серии сериала «Декстер» онлайн без рекламы в озвучке TVShows и высоком качестве Full HD 1080p. Все 8 сезонов, «Новая кровь», «Первородный грех» и «Воскрешение».',
  keywords: 'Dexter смотреть без рекламы, Декстер смотреть онлайн, озвучка TVShows, Dexter TVShows, Декстер без рекламы, сериал Декстер все сезоны, Декстер Новая кровь, Первородный грех, Воскрешение',
  applicationName: 'Dexter смотреть без рекламы в озвучке TVShows',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/favicon-144x144.png', sizes: '144x144', type: 'image/png' },
      { url: '/favicon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/favicon-512x512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }
    ],
    shortcut: '/favicon.ico'
  },
  // Search engine ownership tags: set in the server env, then rebuild.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_VERIFICATION ? { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION } : undefined,
  },
  openGraph: {
    siteName: 'Dexter смотреть без рекламы в озвучке TVShows',
    locale: 'ru_RU',
    title: 'Dexter смотреть без рекламы в озвучке TVShows',
    description: 'Все сезоны и серии культового сериала «Декстер» в Full HD качестве без рекламы в озвучке TVShows.',
    images: [{ url: '/dexter-avatar-og.jpg', width: 1200, height: 630, alt: 'Dexter смотреть без рекламы' }],
    type: 'video.tv_show',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dexter смотреть без рекламы в озвучке TVShows',
    description: 'Смотреть сериал Декстер онлайн без рекламы в Full HD 1080p и озвучке TVShows',
    images: ['/dexter-avatar-og.jpg'],
  }
};

export const viewport = {
  themeColor: '#0a0a0c',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru" className={`${inter.variable} ${cinzel.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/favicon-512x512.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              'name': 'Dexter смотреть без рекламы в озвучке TVShows',
              'alternateName': [
                'Декстер смотреть без рекламы в озвучке TVShows',
                'Dexter TVShows',
                'DexterVerse'
              ],
              'url': 'https://dexterverse.online',
              'description': 'Культовый сериал Декстер (все сезоны) смотреть онлайн без рекламы в озвучке TVShows.'
            })
          }}
        />
        <Script
          id="extension-cleaner"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  function cleanNode(node) {
                    if (!node || node.nodeType !== 1) return;
                    if (node.hasAttribute('bis_skin_checked')) node.removeAttribute('bis_skin_checked');
                    if (node.hasAttribute('bis_register')) node.removeAttribute('bis_register');
                    if (node.attributes) {
                      for (var i = node.attributes.length - 1; i >= 0; i--) {
                        var a = node.attributes[i];
                        if (a && a.name && (a.name.indexOf('bis_') === 0 || a.name.indexOf('__processed_') === 0)) {
                          node.removeAttribute(a.name);
                        }
                      }
                    }
                  }

                  function cleanTree(root) {
                    if (!root) return;
                    cleanNode(root);
                    var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
                    for (var i = 0; i < all.length; i++) cleanNode(all[i]);
                  }

                  var observer = new MutationObserver(function(mutations) {
                    for (var i = 0; i < mutations.length; i++) {
                      var m = mutations[i];
                      if (m.type === 'attributes') {
                        cleanNode(m.target);
                      } else if (m.type === 'childList') {
                        for (var j = 0; j < m.addedNodes.length; j++) {
                          cleanTree(m.addedNodes[j]);
                        }
                      }
                    }
                  });

                  observer.observe(document.documentElement, {
                    attributes: true,
                    childList: true,
                    subtree: true
                  });

                  document.addEventListener('DOMContentLoaded', function() { cleanTree(document.documentElement); });
                  window.addEventListener('load', function() { cleanTree(document.documentElement); });
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning className="text-white">
        <div className="dx-room" aria-hidden="true" />
        <AuthProvider>
          {/* useSearchParams needs its own boundary on static pages */}
          <Suspense fallback={null}><AnalyticsTracker /></Suspense>
          <AuthModal />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
