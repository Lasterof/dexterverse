'use client';

import React from 'react';
import { Play, History, X } from 'lucide-react';
import { setEpisodeWatched } from '@/lib/watchHistory';
import { useProgressMap } from '@/lib/useStored';
import { episodePath, isPlainClick } from '@/lib/seo';
import { EpisodeThumb } from '@/components/EpisodeCard';
import { toast } from '@/components/Toaster';

// "Продолжить просмотр": started but unfinished episodes across the whole franchise.
export default function ContinueWatchingRow({ allSeries = {}, currentSlug, onOpen }) {
  const progress = useProgressMap();
  const items = Object.values(progress)
    .filter((r) => r && allSeries[r.seriesSlug] && r.percent > 0 && !r.isCompleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 8);

  if (items.length === 0) return null;

  return (
    <section className="w-full mb-12" aria-labelledby="continue-title">
      <div className="flex items-center gap-3 mb-4">
        <span className="kn-section-icon" aria-hidden="true"><History className="w-4 h-4" /></span>
        <div>
          <h2 id="continue-title" className="text-white">Продолжить просмотр</h2>
          <p className="text-[13px] text-muted">Серии, которые вы не досмотрели</p>
        </div>
      </div>

      <ul className="dx-bleed flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar swipe-track pb-1">
        {items.map((r) => {
          const series = allSeries[r.seriesSlug];
          const ep = (series.seasons?.[r.season] || []).find((e) => e.episode_number === r.episode);
          const left = r.duration > r.currentTime ? Math.max(1, Math.round((r.duration - r.currentTime) / 60)) : null;
          const name = ep?.name || `Серия ${r.episode}`;
          return (
            <li key={`${r.seriesSlug}_${r.season}_${r.episode}`} className="dx-card group relative shrink-0 w-[68vw] max-w-[300px] sm:w-[300px] snap-start">
              <a
                href={episodePath(r.seriesSlug, r.season, r.episode)}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  onOpen?.(r.seriesSlug, r.season, r.episode);
                }}
                className="block rounded-2xl"
              >
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-surface border border-white/[0.07] group-hover:border-white/25 transition-colors">
                  <EpisodeThumb key={ep?.still_path || series.backdropPath} src={ep?.still_path} fallback={series.backdropPath} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
                    <span className="w-12 h-12 rounded-full bg-black/55 border border-white/25 grid place-items-center group-hover:bg-blood group-hover:border-blood transition-colors">
                      <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                    </span>
                  </span>
                  {left && (
                    <span className="absolute bottom-3 right-2.5 px-1.5 py-0.5 rounded bg-black/75 text-xs font-semibold text-white">
                      Осталось {left} мин
                    </span>
                  )}
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.percent} aria-label={`Просмотрено ${r.percent}%`}>
                    <div className="h-full bg-blood" style={{ width: `${r.percent}%` }} />
                  </div>
                </div>
                <div className="mt-2 text-xs font-semibold text-muted">
                  {r.seriesSlug !== currentSlug ? `${series.name} · ` : ''}Сезон {r.season} · Серия {r.episode}
                </div>
                <h3 className="text-[15px] font-semibold text-white line-clamp-1 group-hover:text-blood-text transition-colors">{name}</h3>
              </a>
              <button
                type="button"
                onClick={() => {
                  setEpisodeWatched(r.seriesSlug, r.season, r.episode, false);
                  toast('Серия убрана из «Продолжить просмотр»');
                }}
                aria-label={`Убрать из списка: ${name}`}
                title="Убрать из списка"
                className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full grid place-items-center bg-black/65 hover:bg-black/85 text-white cursor-pointer transition-opacity [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
