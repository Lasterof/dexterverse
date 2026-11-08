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

export const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

// Plain click stays in-page; modified clicks and crawlers use the real address.
export const inPageClick = (go) => (e) => {
  if (!isPlainClick(e)) return;
  e.preventDefault();
  go();
};

export function pathForSeries(slug) {
  return SERIES_PATHS[slug] || '/';
}

const HOME_TITLE = 'Dexter смотреть без рекламы в озвучке TVShows';

// One source for page titles, used by server metadata and by the client when it switches series/episodes.
export function seriesTitle(slug) {
  if (slug === 'dexter') return HOME_TITLE;
  const info = FRANCHISE_INFO.find((f) => f.slug === slug);
  return info ? `${info.title} (${info.period}) — смотреть онлайн, все серии | DexterVerse` : HOME_TITLE;
}

export function episodePath(slug, season, episode) {
  return `/${slug}/season-${season}/episode-${episode}`;
}

export function findEpisode(slug, season, episode) {
  return (dexterData[slug]?.seasons?.[season] || []).find((e) => e.episode_number === Number(episode)) || null;
}

export function episodeTitle(slug, season, episode) {
  const data = dexterData[slug];
  const ep = findEpisode(slug, season, episode);
  if (!data) return HOME_TITLE;
  const name = ep?.name && !/^Серия \d+$/.test(ep.name) ? ` «${ep.name}»` : '';
  return `${data.name} ${season} сезон ${episode} серия${name} — смотреть онлайн | DexterVerse`;
}

// Every episode in the data, released or not (unreleased pages show the premiere date).
export function allEpisodeParams() {
  return Object.keys(dexterData).flatMap((slug) =>
    Object.entries(dexterData[slug].seasons || {}).flatMap(([season, eps]) =>
      (eps || []).map((ep) => ({ series: slug, season: `season-${season}`, episode: `episode-${ep.episode_number}` }))
    )
  );
}

function clip(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
}

export function episodeMeta(slug, season, episode) {
  const data = dexterData[slug];
  const ep = findEpisode(slug, season, episode);
  if (!data || !ep) return null;
  const path = episodePath(slug, season, episode);
  const title = episodeTitle(slug, season, episode);
  const description = clip(
    `${data.name}, ${season} сезон, ${episode} серия${ep.name ? ` «${ep.name}»` : ''}. ${ep.overview || data.overview || ''} Смотреть онлайн без рекламы в Full HD.`,
    200
  );
  const image = ep.still_path || data.backdropPath || data.posterPath;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      siteName: 'Dexter смотреть без рекламы в озвучке TVShows',
      locale: 'ru_RU',
      type: 'video.episode',
      images: image ? [{ url: image }] : undefined
    },
    twitter: { card: 'summary_large_image', title, description, images: image ? [image] : undefined }
  };
}

export function episodeJsonLd(slug, season, episode) {
  const data = dexterData[slug];
  const ep = findEpisode(slug, season, episode);
  if (!data || !ep) return null;
  const seriesUrl = `${SITE_URL}${pathForSeries(slug) === '/' ? '' : pathForSeries(slug)}`;
  const url = `${SITE_URL}${episodePath(slug, season, episode)}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'TVEpisode',
      name: ep.name || `Серия ${episode}`,
      episodeNumber: Number(episode),
      description: ep.overview || undefined,
      datePublished: ep.air_date || undefined,
      image: ep.still_path || undefined,
      timeRequired: ep.runtime ? `PT${ep.runtime}M` : undefined,
      url,
      inLanguage: 'ru',
      partOfSeason: { '@type': 'TVSeason', seasonNumber: Number(season) },
      partOfSeries: { '@type': 'TVSeries', name: data.name, url: seriesUrl }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DexterVerse', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: data.name, item: seriesUrl },
        { '@type': 'ListItem', position: 3, name: `${season} сезон, ${episode} серия`, item: url }
      ]
    }
  ];
}

export function seriesMeta(slug) {
  const info = FRANCHISE_INFO.find((f) => f.slug === slug);
  const data = dexterData[slug];
  if (!info || !data) return null;

  const title = { absolute: seriesTitle(slug) }; // absolute: the layout template would append a second brand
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
