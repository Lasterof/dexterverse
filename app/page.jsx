import { Suspense } from 'react';
import DexterView from '@/components/DexterView';

export const dynamic = 'force-static';

export default function HomePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#09090d] text-white flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-[#e50938]/20 border-t-[#e50938] rounded-full animate-spin" />
        <span className="text-xs font-bold text-[#8a8d98] uppercase tracking-wider">Загрузка вселенной Декстера...</span>
      </div>
    }>
      <DexterView />
    </Suspense>
  );
}
