'use client';

import React, { useEffect, useState } from 'react';
import { Play, History } from 'lucide-react';
import { getAllProgress } from '@/lib/watchHistory';
import { episodePath, isPlainClick } from '@/lib/seo';
import { img } from '@/lib/img';

// "Продолжить просмотр": started but unfinished episodes across the whole franchise.
export default function ContinueWatchingRow({ allSeries = {}, currentSlug, onOpen }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const read = () => {
      const list = Object.values(getAllProgress())
        .filter((r) => r && r.seriesSlug && allSeries[r.seriesSlug] && r.percent > 0 && !r.isCompleted)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, 8);
      setItems(list);
    };
    read();
    const interval = setInterval(read, 8000);
    return () => clearInterval(interval);
  }, [allSeries]);

  if (items.length === 0) return null;

  return (
    <section className="w-full mb-12" aria-label="Продолжить просмотр">
      <div className="flex items-center gap-3 mb-4">
        <span className="kn-section-icon"><History className="w-4 h-4" /></span>
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Продолжить просмотр</h2>
          <p className="text-xs text-[#a3a3ad]">Серии, которые вы не досмотрели</p>
        </div>
      </div>

      <div className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar swipe-track -mx-[var(--page-edge)] px-[var(--page-edge)] scroll-px-[var(--page-edge)] sm:mx-0 sm:px-0 pb-1">
        {items.map((r) => {
          const series = allSeries[r.seriesSlug];
          const ep = (series.seasons?.[r.season] || []).find((e) => e.episode_number === r.episode);
          const left = r.duration > r.currentTime ? Math.max(1, Math.round((r.duration - r.currentTime) / 60)) : null;
          return (
            <a
              key={`${r.seriesSlug}_${r.season}_${r.episode}`}
              href={episodePath(r.seriesSlug, r.season, r.episode)}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onOpen?.(r.seriesSlug, r.season, r.episode);
              }}
              className="dx-card group shrink-0 w-[68vw] max-w-[300px] sm:w-[300px] snap-start"
            >
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#151518] border border-white/[0.07] group-hover:border-white/25 transition-colors">
                {(ep?.still_path || series.backdropPath) && (
                  <img
                    onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                    src={img(ep?.still_path || series.backdropPath, 500)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-sm border border-white/25 grid place-items-center group-hover:bg-[#c8102e] group-hover:border-[#c8102e] transition-colors">
                    <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                  </span>
                </span>
                {left && (
                  <span className="absolute bottom-3 right-2.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white">
                    Осталось {left} мин
                  </span>
                )}
                <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                  <div className="h-full bg-[#c8102e]" style={{ width: `${r.percent}%` }} />
                </div>
              </div>
              <div className="mt-2 text-[11px] font-semibold text-[#a3a3ad]">
                {r.seriesSlug !== currentSlug ? `${series.name} · ` : ''}Сезон {r.season} · Серия {r.episode}
              </div>
              <h3 className="text-sm font-semibold text-white line-clamp-1 group-hover:text-[#ff4b72] transition-colors">
                {ep?.name || `Серия ${r.episode}`}
              </h3>
            </a>
          );
        })}
      </div>
    </section>
  );
}
