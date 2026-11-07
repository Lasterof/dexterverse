// Public site facts used by the info pages. Set NEXT_PUBLIC_CONTACT_EMAIL in the
// server env (e.g. .env.local) and rebuild; until then the pages show no email.
export const SITE_NAME = 'DexterVerse';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dexterverse.online';
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
export const UPDATED = '7 ноября 2026';

export const INFO_PAGES = [
  { href: '/about', title: 'О проекте' },
  { href: '/contacts', title: 'Контакты' },
  { href: '/privacy', title: 'Конфиденциальность' },
  { href: '/terms', title: 'Условия' },
  { href: '/dmca', title: 'Правообладателям' }
];
