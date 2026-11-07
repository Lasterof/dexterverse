// Admin pages must never be indexed
export const metadata = {
  title: 'Админка — DexterVerse',
  robots: { index: false, follow: false }
};

export default function AdminLayout({ children }) {
  return <div data-no-zoom>{children}</div>;
}
