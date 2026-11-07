import dexterData from '@/data/dexterSeries.json';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import { SITE_URL } from '@/lib/site';

// slug -> public path. The original series lives on "/".
export const SERIES_PATHS = {
  dexter: '/',
  'new-blood': '/new-blood',
  'original-sin': '/original-sin',
  resurrection: '/resurrection'
};

export const EXTRA_SERIES_SLUGS = ['new-blood', 'original-sin', 'resurrection'];

export function pathForSeries(slug) {
  return SERIES_PATHS[slug] || '/';
}

export function seriesMeta(slug) {
  const info = FRANCHISE_INFO.find((f) => f.slug === slug);
  const data = dexterData[slug];
  if (!info || !data) return null;

  const title = `${info.title} (${info.period}) — смотреть онлайн, все серии | DexterVerse`;
  const description = `${info.summary} ${info.seasons}, ${info.episodes}: описание, актёры, список серий и озвучки (TVShows, LostFilm, NovaFilm и другие) на фан-портале DexterVerse.`;
  const path = pathForSeries(slug);
  const image = data.backdropPath || data.posterPath;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${info.title} — смотреть онлайн`,
      description: info.summary,
      url: `${SITE_URL}${path === '/' ? '' : path}`,
      siteName: 'Dexter смотреть без рекламы в озвучке TVShows',
      locale: 'ru_RU',
      type: 'video.tv_show',
      images: image ? [{ url: image }] : undefined
    },
    twitter: {
      card: 'summary_large_image',
      title: `${info.title} — смотреть онлайн`,
      description: info.summary,
      images: image ? [image] : undefined
    }
  };
}

// schema.org TVSeries. No aggregateRating on purpose: only real data goes here.
export function tvSeriesJsonLd(slug) {
  const info = FRANCHISE_INFO.find((f) => f.slug === slug);
  const data = dexterData[slug];
  if (!info || !data) return null;
  const startYear = (info.period.match(/\d{4}/) || [data.year])[0];

  return {
    '@context': 'https://schema.org',
    '@type': 'TVSeries',
    name: info.title,
    alternateName: data.originalName || undefined,
    description: data.overview || info.summary,
    url: `${SITE_URL}${pathForSeries(slug) === '/' ? '' : pathForSeries(slug)}`,
    image: data.posterPath || undefined,
    inLanguage: 'ru',
    contentRating: '18+',
    startDate: startYear ? String(startYear) : undefined,
    numberOfSeasons: data.numberOfSeasons,
    numberOfEpisodes: data.totalEpisodes || undefined,
    genre: data.genres,
    actor: (data.cast || []).slice(0, 5).map((c) => ({ '@type': 'Person', name: c.name }))
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Dexter смотреть без рекламы в озвучке TVShows',
    alternateName: [
      'Декстер смотреть без рекламы в озвучке TVShows',
      'Dexter TVShows',
      'DexterVerse'
    ],
    url: SITE_URL,
    inLanguage: 'ru'
  };
}
