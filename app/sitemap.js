import { INFO_PAGES, SITE_URL } from '@/lib/site';
import { EXTRA_SERIES_SLUGS, pathForSeries } from '@/lib/seo';

export const dynamic = 'force-static';

// Only real pages. Episodes are not separate pages (they are "?s=&e=" states of a
// series page), listing 140+ near-identical URLs made search engines treat them
// as duplicates of the home page.
export default function sitemap() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL;
  const lastModified = new Date().toISOString();

  return [
    { url: `${baseUrl}/`, lastModified, changeFrequency: 'weekly', priority: 1.0 },
    ...EXTRA_SERIES_SLUGS.map((slug) => ({
      url: `${baseUrl}${pathForSeries(slug)}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9
    })),
    ...INFO_PAGES.map((p) => ({
      url: `${baseUrl}${p.href}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.3
    }))
  ];
}
