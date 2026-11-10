import './globals.css';
import { Suspense } from 'react';
import { Inter, Sofia_Sans_Extra_Condensed } from 'next/font/google';
import { AuthProvider } from '@/components/AuthContext';
import AuthModal from '@/components/AuthModal';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import Toaster from '@/components/Toaster';

// Self-hosted by next/font: no render-blocking request chain to Google Fonts.
// Inter is a variable font: one file covers every weight.
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });

const display = Sofia_Sans_Extra_Condensed({ subsets: ['latin', 'cyrillic'], weight: ['800'], variable: '--font-display-face', display: 'swap' });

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
    <html lang="ru" className={`${inter.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* Posters and stills come through this image CDN (lib/img.js) */}
        <link rel="preconnect" href="https://wsrv.nl" crossOrigin="anonymous" />
      </head>
      <body suppressHydrationWarning className="text-white">
        <a href="#main" className="dx-skip-link">Перейти к содержимому</a>
        <div className="dx-room" aria-hidden="true" />
        <AuthProvider>
          {/* useSearchParams needs its own boundary on static pages */}
          <Suspense fallback={null}><AnalyticsTracker /></Suspense>
          <AuthModal />
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
