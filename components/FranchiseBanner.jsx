'use client';

import React from 'react';
import { Layers, Star, Play, Bookmark } from 'lucide-react';
import { img } from '@/lib/img';
import { pathForSeries, inPageClick } from '@/lib/seo';
import { useBookmarkedSeries } from '@/lib/useStored';
import { RELEASE_SCHEDULE } from '@/lib/voices';

// "Вселенная Декстера" — KinoNova-style poster cards
export default function FranchiseBanner({ seriesList = [], seriesData = {}, currentSlug, onSelectSeries }) {
  const bookmarks = useBookmarkedSeries();

  return (
    <section className="w-full mb-12" aria-labelledby="franchise-title">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon" aria-hidden="true"><Layers className="w-4 h-4" /></span>
          <div>
            <h2 id="franchise-title" className="text-white">Вселенная Декстера</h2>
            <p className="text-[13px] text-muted">Оригинал, сиквелы и приквел — выберите сериал</p>
          </div>
        </div>
        <span className="hidden sm:inline text-[13px] text-muted">{seriesList.length} сериала</span>
      </div>

      <div className="flex gap-3 sm:gap-5 overflow-x-auto no-scrollbar swipe-track dx-bleed pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {seriesList.map((item) => {
          const data = seriesData[item.slug] || {};
          const isActive = currentSlug === item.slug;
          return (
            <a
              key={item.slug}
              href={pathForSeries(item.slug)}
              aria-current={isActive ? 'page' : undefined}
              onClick={inPageClick(() => onSelectSeries(item.slug))}
              className="dx-card group block text-left shrink-0 w-[40vw] max-w-[190px] sm:w-[190px] lg:w-auto sm:max-w-none cursor-pointer snap-start"
            >
              <div className={`relative aspect-[2/3] lg:aspect-[16/10] rounded-2xl overflow-hidden bg-surface border transition-all duration-300 ${
                isActive
                  ? 'border-blood ring-2 ring-blood/40 shadow-xl shadow-blood/20'
                  : 'border-white/[0.07] group-hover:border-white/25'
              }`}>
                {data.posterPath && (
                  <picture>
                    {data.backdropPath && <source media="(min-width: 1024px)" srcSet={img(data.backdropPath, 828)} />}
                    <img
                      src={img(data.posterPath, 400)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                      className="w-full h-full object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-105"
                    />
                  </picture>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                {data.rating && (
                  <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-[11px] font-bold text-white">
                    <span className="px-1 rounded bg-imdb text-black text-[10px] font-black leading-tight tracking-wider">IMDb</span>
                    <span className="flex items-center gap-0.5 text-imdb">
                      <Star className="w-3 h-3 fill-imdb" />
                      {data.rating}
                    </span>
                  </span>
                )}

                {isActive ? (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-blood text-white text-[11px] font-bold uppercase tracking-wide">
                    Смотрите сейчас
                  </span>
                ) : RELEASE_SCHEDULE[item.slug] ? (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white text-black text-[11px] font-bold uppercase tracking-wide">
                    Новые серии
                  </span>
                ) : null}

                {bookmarks.includes(item.slug) && (
                  <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/70 backdrop-blur-sm grid place-items-center text-blood-text" title="В закладках" aria-label="В закладках">
                    <Bookmark className="w-3.5 h-3.5 fill-current" />
                  </span>
                )}

                <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true">
                  <span className="w-12 h-12 rounded-full bg-blood grid place-items-center shadow-lg shadow-blood/40">
                    <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                  </span>
                </div>
              </div>

              <h3 className={`mt-2.5 text-[15px] font-semibold leading-snug line-clamp-2 transition-colors ${
                isActive ? 'text-white' : 'text-soft group-hover:text-white'
              }`}>
                {item.title}
              </h3>
              <p className="text-[13px] text-muted mt-0.5">
                {item.period} • {item.seasons}
              </p>
            </a>
          );
        })}
      </div>
    </section>
  );
}
