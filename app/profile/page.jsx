import InfoPage from '@/components/InfoPage';
import ProfileView from '@/components/ProfileView';

export const metadata = { title: 'Профиль', robots: { index: false, follow: false } };

export default function ProfilePage() {
  return (
    <InfoPage title="Профиль" lead="Что вы смотрите и сколько серий уже позади." showUpdated={false}>
      <ProfileView />
    </InfoPage>
  );
}
