import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import DexterView from '@/components/DexterView';
import { EXTRA_SERIES_SLUGS, seriesMeta, tvSeriesJsonLd } from '@/lib/seo';

// Real, indexable page for every spin-off: own URL, title, description,
// canonical and structured data (the original series lives on "/").
export const dynamicParams = false;

export function generateStaticParams() {
  return EXTRA_SERIES_SLUGS.map((series) => ({ series }));
}

export async function generateMetadata({ params }) {
  const { series } = await params;
  return seriesMeta(series) || {};
}

export default async function SeriesPage({ params }) {
  const { series } = await params;
  if (!EXTRA_SERIES_SLUGS.includes(series)) notFound();
  const jsonLd = tvSeriesJsonLd(series);

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      )}
      <Suspense fallback={<div className="min-h-screen bg-[#09090d]" />}>
        <DexterView initialSlug={series} />
      </Suspense>
    </>
  );
}
