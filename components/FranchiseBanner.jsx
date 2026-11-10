'use client';

import React, { useEffect, useState } from 'react';
import { Layers, Star, Play, Bookmark } from 'lucide-react';
import { img } from '@/lib/img';
import { pathForSeries, inPageClick } from '@/lib/seo';

// "Вселенная Декстера" — KinoNova-style poster cards
export default function FranchiseBanner({ seriesList = [], seriesData = {}, currentSlug, onSelectSeries }) {
  const [bookmarks, setBookmarks] = useState([]);

  useEffect(() => {
    const read = () => {
      try { setBookmarks(JSON.parse(localStorage.getItem('dexter_bookmarks') || '[]')); } catch {}
    };
    read();
    window.addEventListener('dexter-bookmarks', read);
    return () => window.removeEventListener('dexter-bookmarks', read);
  }, []);

  return (
    <section className="w-full mb-12">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon"><Layers className="w-4 h-4" /></span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Вселенная Декстера</h2>
            <p className="text-xs text-[#a3a3ad]">Оригинал, сиквелы и приквел — выберите сериал</p>
          </div>
        </div>
        <span className="hidden sm:inline text-xs text-[#a3a3ad]">{seriesList.length} проекта</span>
      </div>

      <div className="flex gap-3 sm:gap-5 overflow-x-auto no-scrollbar swipe-track -mx-[var(--page-edge)] px-[var(--page-edge)] scroll-px-[var(--page-edge)] sm:mx-0 sm:px-0 pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {seriesList.map((item) => {
          const data = seriesData[item.slug] || {};
          const isActive = currentSlug === item.slug;
          return (
            <a
              key={item.slug}
              href={pathForSeries(item.slug)}
              onClick={inPageClick(() => onSelectSeries(item.slug))}
              className="group block text-left shrink-0 w-[40vw] max-w-[190px] sm:w-[190px] lg:w-auto sm:max-w-none cursor-pointer snap-start"
            >
              <div className={`relative aspect-[2/3] lg:aspect-[16/10] rounded-2xl overflow-hidden bg-[#151518] border transition-all duration-300 ${
                isActive
                  ? 'border-[#c8102e] ring-2 ring-[#c8102e]/40 shadow-xl shadow-[#c8102e]/20'
                  : 'border-white/[0.07] group-hover:border-white/25 group-hover:-translate-y-1'
              }`}>
                {data.posterPath && (
                  <picture>
                    {data.backdropPath && <source media="(min-width: 1024px)" srcSet={img(data.backdropPath, 828)} />}
                    <img
                      src={img(data.posterPath, 400)}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-105"
                    />
                  </picture>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                {data.rating && (
                  <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-[11px] font-bold text-white">
                    <span className="px-1 py-0.2 rounded bg-[#f5c518] text-black text-[9px] font-black leading-tight tracking-wider">IMDb</span>
                    <span className="flex items-center gap-0.5 text-[#f5c518]">
                      <Star className="w-3 h-3 fill-[#f5c518]" />
                      {data.rating}
                    </span>
                  </span>
                )}

                {isActive ? (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#c8102e] text-white text-[10px] font-bold uppercase tracking-wide">
                    Смотрите сейчас
                  </span>
                ) : item.slug === 'resurrection' ? (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white text-black text-[10px] font-bold uppercase tracking-wide">
                    Новый сезон
                  </span>
                ) : null}

                {bookmarks.includes(item.slug) && (
                  <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/70 backdrop-blur-sm grid place-items-center text-[#ff4b72]" title="В закладках" aria-label="В закладках">
                    <Bookmark className="w-3.5 h-3.5 fill-current" />
                  </span>
                )}

                <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="w-12 h-12 rounded-full bg-[#c8102e] grid place-items-center shadow-lg shadow-[#c8102e]/40">
                    <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                  </span>
                </div>
              </div>

              <h3 className={`mt-2.5 text-sm font-semibold leading-snug line-clamp-2 transition-colors ${
                isActive ? 'text-white' : 'text-[#d1d5db] group-hover:text-white'
              }`}>
                {item.title}
              </h3>
              <p className="text-[12px] text-[#a3a3ad] mt-0.5">
                {item.period} • {item.seasons}
              </p>
            </a>
          );
        })}
      </div>
    </section>
  );
}
