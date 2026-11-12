import { SITE_NAME } from '@/lib/site';

export default function manifest() {
  return {
    name: 'DexterVerse — вселенная Декстера',
    short_name: SITE_NAME,
    lang: 'ru',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0c',
    theme_color: '#0a0a0c',
    icons: [
      { src: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { src: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { src: '/favicon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/favicon-512x512.png', sizes: '512x512', type: 'image/png' }
    ]
  };
}
