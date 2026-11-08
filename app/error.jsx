'use client';

import InfoPage from '@/components/InfoPage';

export default function Error({ reset }) {
  return (
    <InfoPage title="Что-то пошло не так" lead="Страница не загрузилась из-за ошибки. Попробуйте ещё раз." showUpdated={false}>
      <button
        type="button"
        onClick={() => reset()}
        className="h-11 px-6 rounded-xl bg-[#e50938] hover:bg-[#ff1a4a] text-white text-sm font-bold cursor-pointer transition-colors"
      >
        Обновить
      </button>
    </InfoPage>
  );
}
