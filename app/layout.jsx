import './globals.css';
import Script from 'next/script';
import { AuthProvider } from '@/components/AuthContext';
import AuthModal from '@/components/AuthModal';
import AnalyticsTracker from '@/components/AnalyticsTracker';

export const metadata = {
  metadataBase: new URL('https://dexterverse.online'),
  referrer: 'no-referrer',
  title: 'Декстер (Dexter) — Смотреть все сезоны онлайн в Full HD 1080p без рекламы | DEXTER FAN',
  description: 'Официальный фан-портал сериала «Декстер». Смотрите онлайн все 8 сезонов «Декстер», «Новая кровь», «Первородный грех» и «Воскрешение» в Full HD 1080p с озвучкой LostFilm, NovaFilm, HDRezka без рекламы.',
  keywords: 'Декстер смотреть онлайн, Dexter, Декстер все сезоны, Декстер Новая кровь, Декстер Первородный грех, Декстер Воскрешение, LostFilm, смотреть без рекламы',
  openGraph: {
    title: 'Декстер — Вселенная Декстера Моргана онлайн',
    description: 'Все сезоны и серии культового сериала «Декстер» в Full HD качестве без рекламы.',
    images: [{ url: 'https://image.tmdb.org/t/p/original/nS5ZSmrX92lu1GYAlXZye1mkDfd.jpg' }],
    type: 'video.tv_show',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Декстер — Все сезоны онлайн | DEXTER FAN',
    description: 'Смотреть сериал Декстер онлайн без рекламы в Full HD 1080p',
    images: ['https://image.tmdb.org/t/p/original/nS5ZSmrX92lu1GYAlXZye1mkDfd.jpg'],
  }
};

export const viewport = {
  themeColor: '#07070a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🩸</text></svg>" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'TVSeries',
              'name': 'Декстер',
              'alternateName': 'Dexter',
              'description': 'Культовый криминальный сериал о судмедэксперте полиции Майами Декстере Моргане.',
              'image': 'https://image.tmdb.org/t/p/original/nS5ZSmrX92lu1GYAlXZye1mkDfd.jpg',
              'inLanguage': 'ru',
              'contentRating': '18+',
              'numberOfSeasons': 8,
              'numberOfEpisodes': 96,
              'genre': ['Криминал', 'Драма', 'Детектив', 'Триллер'],
              'aggregateRating': {
                '@type': 'AggregateRating',
                'ratingValue': '8.6',
                'bestRating': '10',
                'ratingCount': '770000'
              },
              'actor': [
                { '@type': 'Person', 'name': 'Майкл Си. Холл' },
                { '@type': 'Person', 'name': 'Дженнифер Карпентер' },
                { '@type': 'Person', 'name': 'Джеймс Римар' },
                { '@type': 'Person', 'name': 'Дэвид Зайас' }
              ]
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
      <body suppressHydrationWarning className="bg-[#07070a] text-white">
        <AuthProvider>
          <AnalyticsTracker />
          <AuthModal />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
