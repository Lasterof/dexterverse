import DexterView from '@/components/DexterView';
import { seriesMeta, tvSeriesJsonLd, websiteJsonLd } from '@/lib/seo';

export const dynamic = 'force-static';

const base = seriesMeta('dexter');

// Home = the original series. Every "/?series=…&s=…&e=…" variant points here.
export const metadata = {
  ...base,
  title: 'Dexter смотреть без рекламы в озвучке TVShows',
  alternates: { canonical: '/' }
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(tvSeriesJsonLd('dexter')) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd()) }} />
      <DexterView />
    </>
  );
}
