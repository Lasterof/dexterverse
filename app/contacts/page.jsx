import Link from 'next/link';
import InfoPage from '@/components/InfoPage';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata = {
  title: 'Контакты — DexterVerse',
  description: 'Как связаться с администрацией DexterVerse: вопросы, ошибки, предложения, жалобы.',
  alternates: { canonical: '/contacts' }
};

export default function ContactsPage() {
  return (
    <InfoPage title="Контакты" lead="Мы читаем всё, что приходит, и отвечаем в течение нескольких дней." showUpdated={false}>
      <section>
        <h2>Написать администрации</h2>
        {CONTACT_EMAIL ? (
          <p>Почта: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        ) : (
          <p>Адрес почты будет добавлен в ближайшее время.</p>
        )}
        <p>В письме укажите, о чём вы пишете: ошибка на сайте, вопрос по аккаунту, предложение или жалоба на отзыв.</p>
      </section>

      <section>
        <h2>Что можно написать</h2>
        <ul>
          <li>Не воспроизводится серия — укажите сериал, сезон, серию и сервер плеера.</li>
          <li>Проблема со входом или подтверждением почты.</li>
          <li>Удаление аккаунта и ваших данных — см. <Link href="/privacy">политику конфиденциальности</Link>.</li>
          <li>Жалоба на отзыв, нарушающий правила.</li>
        </ul>
      </section>

      <section>
        <h2>Правообладателям</h2>
        <p>Если вы считаете, что материал нарушает ваши права, воспользуйтесь страницей <Link href="/dmca">«Правообладателям»</Link>.</p>
      </section>
    </InfoPage>
  );
}
