import Link from 'next/link';
import InfoPage from '@/components/InfoPage';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import { pathForSeries } from '@/lib/seo';

export const metadata = { title: 'Страница не найдена' };

export default function NotFound() {
  return (
    <InfoPage title="Страница не найдена" lead="Такого адреса нет: возможно, ссылка устарела или в ней опечатка." showUpdated={false}>
      <div>
        <h2>Что посмотреть</h2>
        <ul>
          {FRANCHISE_INFO.map((f) => (
            <li key={f.slug}><Link href={pathForSeries(f.slug)}>{f.title}</Link></li>
          ))}
        </ul>
      </div>
    </InfoPage>
  );
}
