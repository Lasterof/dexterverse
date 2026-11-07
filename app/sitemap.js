import { INFO_PAGES, SITE_URL } from '@/lib/site';
import { EXTRA_SERIES_SLUGS, pathForSeries, allEpisodeParams } from '@/lib/seo';
import { getEpisodeStatus } from '@/lib/voices';

export const dynamic = 'force-static';

// Only real pages. "?season=&episode=" variants stay out (same HTML as the series
// page, they were treated as duplicates). Episode pages have their own server-
// rendered title, text and schema, so released ones are listed.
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
    ...allEpisodeParams()
      .filter((p) => getEpisodeStatus(p.series, p.season.slice(7), p.episode.slice(8)).isReleased)
      .map((p) => ({
        url: `${baseUrl}/${p.series}/${p.season}/${p.episode}`,
        lastModified,
        changeFrequency: 'monthly',
        priority: 0.6
      })),
    ...INFO_PAGES.map((p) => ({
      url: `${baseUrl}${p.href}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.3
    }))
  ];
}
