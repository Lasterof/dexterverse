import dexterData from '@/data/dexterSeries.json';
import { INFO_PAGES } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dexterverse.online';
  const currentDate = new Date().toISOString();

  const entries = [
    // Main Landing Page
    {
      url: `${baseUrl}/`,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: 1.0,
    },
  ];

  INFO_PAGES.forEach((p) => {
    entries.push({ url: `${baseUrl}${p.href}`, lastModified: currentDate, changeFrequency: 'monthly', priority: 0.3 });
  });

  // Franchise Series Pages
  Object.keys(dexterData).forEach((slug) => {
    const series = dexterData[slug];
    entries.push({
      url: `${baseUrl}/?series=${slug}`,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: slug === 'dexter' ? 0.95 : 0.9,
    });

    // Seasons & Episodes
    if (series.seasons) {
      Object.keys(series.seasons).forEach((seasonNum) => {
        const episodes = series.seasons[seasonNum] || [];
        episodes.forEach((ep) => {
          entries.push({
            url: `${baseUrl}/?series=${slug}&s=${seasonNum}&e=${ep.episode_number}`,
            lastModified: currentDate,
            changeFrequency: 'weekly',
            priority: 0.8,
          });
        });
      });
    }
  });

  return entries;
}
