import { notFound } from 'next/navigation';
import DexterView from '@/components/DexterView';
import { allEpisodeParams, episodeMeta, episodeJsonLd } from '@/lib/seo';

// One indexable page per episode: /new-blood/season-1/episode-3. Unknown
// combinations 404; new episodes appear after the next build.
export const dynamicParams = false;

export function generateStaticParams() {
  return allEpisodeParams();
}

async function parse(params) {
  const { series, season, episode } = await params;
  const s = Number(/^season-(\d+)$/.exec(season)?.[1]);
  const e = Number(/^episode-(\d+)$/.exec(episode)?.[1]);
  return { series, s, e };
}

export async function generateMetadata({ params }) {
  const { series, s, e } = await parse(params);
  return episodeMeta(series, s, e) || {};
}

export default async function EpisodePage({ params }) {
  const { series, s, e } = await parse(params);
  const jsonLd = episodeJsonLd(series, s, e);
  if (!jsonLd) notFound();

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <DexterView initialSlug={series} initialSeason={s} initialEpisode={e} />
    </>
  );
}
