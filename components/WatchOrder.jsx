'use client';

import React, { useState } from 'react';
import { Route } from 'lucide-react';
import { pathForSeries, inPageClick } from '@/lib/seo';
import { useProgressMap } from '@/lib/useStored';

// Two honest ways through the franchise. The story order follows the years the shows are set in.
const ORDERS = {
  release: {
    label: 'Как выходили',
    hint: 'Так сериалы видели зрители: отсылки и повороты работают, как задумано. Лучший выбор для первого знакомства.',
    steps: ['dexter', 'new-blood', 'original-sin', 'resurrection']
  },
  story: {
    label: 'По хронологии сюжета',
    hint: 'От юности Декстера к настоящему. Приквел раскрывает события оригинала, поэтому этот порядок лучше для пересмотра.',
    steps: ['original-sin', 'dexter', 'new-blood', 'resurrection']
  }
};

const NOTES = {
  dexter: 'Майами, 2006–2013. Судмедэксперт днём, каратель убийц ночью.',
  'new-blood': 'Десять лет спустя, Айрон-Лейк. Декстер живёт под чужим именем.',
  'original-sin': 'Майами, 1991 год. Стажёр полиции и рождение Кодекса Гарри.',
  resurrection: 'Продолжение «Новой крови». Сериал ещё выходит.'
};

export default function WatchOrder({ seriesList = [], seriesData = {}, currentSlug, onSelectSeries }) {
  const [mode, setMode] = useState('release');
  const progress = useProgressMap();
  const order = ORDERS[mode];
  const watched = (slug) => Object.values(progress).filter((r) => r.seriesSlug === slug && r.isCompleted).length;

  return (
    <section className="w-full mb-12 kn-surface rounded-3xl p-4 sm:p-6 lg:p-8" aria-labelledby="order-title">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon" aria-hidden="true"><Route className="w-4 h-4" /></span>
          <h2 id="order-title" className="text-white">В каком порядке смотреть</h2>
        </div>
        <div className="flex gap-2" role="group" aria-label="Порядок просмотра">
          {Object.entries(ORDERS).map(([id, o]) => (
            <button key={id} type="button" className="dx-chip" aria-pressed={mode === id} onClick={() => setMode(id)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-body max-w-3xl mb-6" aria-live="polite">{order.hint}</p>

      <ol key={mode} className="dx-grid-in grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {order.steps.map((slug, i) => {
          const info = seriesList.find((f) => f.slug === slug);
          const data = seriesData[slug];
          if (!info || !data) return null;
          const total = data.totalEpisodes || 0;
          const done = watched(slug);
          const isCurrent = slug === currentSlug;
          return (
            <li key={slug} style={{ '--i': i }}>
              <a
                href={pathForSeries(slug)}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={inPageClick(() => onSelectSeries?.(slug))}
                className={`group h-full flex gap-3.5 p-3.5 rounded-2xl bg-well border transition-colors ${isCurrent ? 'border-blood/70' : 'border-white/[0.07] hover:border-white/25'}`}
              >
                <span className="font-display text-5xl leading-[0.8] text-blood-text w-7 shrink-0 pt-1" aria-hidden="true">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-white group-hover:text-blood-text transition-colors">{info.title}</span>
                  <span className="block text-[13px] text-muted mt-0.5">{info.period} · {info.seasons}</span>
                  <span className="block text-[13px] text-body mt-1.5 leading-snug">{NOTES[slug]}</span>
                  {done > 0 && (
                    <span className="block text-xs font-semibold text-emerald-300 mt-2">
                      Просмотрено {done}{total ? ` из ${total}` : ''}
                    </span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
