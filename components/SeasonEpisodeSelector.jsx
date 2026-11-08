'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Clock, Star, Check, ListVideo, Lock, Search } from 'lucide-react';
import { searchEpisodes } from '@/lib/search';
import { getAllProgress } from '@/lib/watchHistory';
import { img } from '@/lib/img';
import { isSeasonReleased, getEpisodeStatus } from '@/lib/voices';
import { episodePath } from '@/lib/seo';

// Left click without modifiers stays in-page; anything else keeps normal link behaviour.
const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function EpisodeThumb({ src, fallback, alt }) {
  const [current, setCurrent] = useState(src || fallback);
  useEffect(() => setCurrent(src || fallback), [src, fallback]);
  if (!current) {
    return <div className="w-full h-full grid place-items-center text-xs text-[#5d606b] font-bold">DEXTER</div>;
  }
  return (
    <img
      src={current}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => { if (current !== fallback) setCurrent(fallback); }}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
    />
  );
}

export default function SeasonEpisodeSelector({
  seriesSlug = 'dexter',
  seasons = {},
  totalSeasons = 8,
  selectedSeason = 1,
  selectedEpisode = 1,
  onSelectEpisode,
  onSelectSeason,
  backdropFallback = '',
  allSeries = {}
}) {
  const [progressMap, setProgressMap] = useState({});
  const [query, setQuery] = useState('');
  const searching = query.trim().length >= 2;
  const results = searching ? searchEpisodes(allSeries, query) : [];
  const tabsRef = useRef(null);

  useEffect(() => {
    setProgressMap(getAllProgress());
    const interval = setInterval(() => setProgressMap(getAllProgress()), 4000);
    return () => clearInterval(interval);
  }, []);

  // keep the active season tab in view on mobile
  useEffect(() => {
    const box = tabsRef.current;
    const el = box?.querySelector('[data-active="true"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [selectedSeason]);

  const seasonNumbers = Array.from({ length: totalSeasons }, (_, i) => i + 1);
  const currentEpisodes = seasons[selectedSeason] || [];
  const fallbackThumb = img(backdropFallback, 500);

  return (
    <section className="w-full mb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon"><ListVideo className="w-4 h-4" /></span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Сезоны и серии</h2>
            <p className="text-xs text-[#8a8d98]">{selectedSeason} сезон · {currentEpisodes.length} серий</p>
          </div>
        </div>

        {totalSeasons > 1 && (
          <div ref={tabsRef} className="flex items-center gap-1 p-1 rounded-xl bg-[#121218] border border-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
            {seasonNumbers.map((s) => {
              const isSelected = selectedSeason === s;
              return (
                <a
                  key={s}
                  href={episodePath(seriesSlug, s, 1)}
                  data-active={isSelected}
                  onClick={(e) => { if (isPlainClick(e)) { e.preventDefault(); onSelectSeason(s); } }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected ? 'bg-white text-black' : 'text-[#8a8d98] hover:text-white'
                  }`}
                >
                  <span>Сезон {s}</span>
                  {seriesSlug === 'resurrection' && s === 2 && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#e50938]" />
                  )}
                </a>
              );
            })}
          </div>
        )}
      </div>

      {!isSeasonReleased(seriesSlug, selectedSeason) && (
        <div className="mb-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 grid place-items-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
            <div>
              <div className="text-xs font-bold text-amber-300">1 сезон ещё не вышел в онлайн-прокат</div>
              <div className="text-[11px] text-[#8a8d98]">Серии находятся в производстве. Вы можете посмотреть доступный 2 сезон прямо сейчас.</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectSeason(2)}
            className="px-3.5 py-1.5 rounded-lg bg-[#e50938] text-white text-xs font-bold self-start sm:self-auto hover:bg-[#ff1e4d] transition-all cursor-pointer whitespace-nowrap shadow-md shadow-[#e50938]/30"
          >
            Смотреть 2 сезон ▶
          </button>
        </div>
      )}

      <div className="relative mb-5">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8a8d98] pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск серии: название, сюжет или 3x05"
          aria-label="Поиск по сериям всех сериалов"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#121218] border border-white/[0.07] focus:border-white/25 outline-none text-base sm:text-sm text-white placeholder:text-[#8a8d98]"
        />
      </div>

      {searching && (
        <div className="space-y-1">
          {results.length === 0 && <p className="py-6 text-center text-sm text-[#8a8d98]">Ничего не нашлось. Попробуйте другое слово.</p>}
          {results.map((r) => {
            const status = getEpisodeStatus(r.slug, r.season, r.episode);
            return (
              <a
                key={`${r.slug}-${r.season}-${r.episode}`}
                href={episodePath(r.slug, r.season, r.episode)}
                onClick={(e) => {
                  setQuery('');
                  if (r.slug === seriesSlug && status.isReleased && isPlainClick(e)) {
                    e.preventDefault();
                    onSelectEpisode(r.season, r.episode);
                  }
                }}
                className="group flex gap-3 p-2 rounded-2xl hover:bg-white/[0.04] transition-colors"
              >
                <div className="w-28 sm:w-36 aspect-video shrink-0 rounded-xl overflow-hidden bg-[#121218]">
                  <EpisodeThumb src={img(r.still_path, 300)} fallback={fallbackThumb} alt="" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#8a8d98]">
                    {r.seriesName} · {r.season}×{String(r.episode).padStart(2, '0')}
                    {!status.isReleased && <span className="text-amber-400"> · Выйдет {status.releaseDate}</span>}
                  </div>
                  <h3 className="text-sm font-semibold text-white group-hover:text-[#ff4b72] line-clamp-1">{r.name}</h3>
                  <p className="text-[12px] text-[#8a8d98] line-clamp-2 mt-0.5 leading-relaxed">{r.overview}</p>
                </div>
              </a>
            );
          })}
        </div>
      )}

      <div className={`grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 ${searching ? 'hidden' : ''}`}>
        {currentEpisodes.map((ep) => {
          const isPlaying = selectedSeason === ep.season_number && selectedEpisode === ep.episode_number;
          const prog = progressMap[`${seriesSlug}_s${selectedSeason}_e${ep.episode_number}`];
          const isWatched = prog?.isCompleted;
          const progressPercent = prog?.percent || 0;
          const epStatus = getEpisodeStatus(seriesSlug, selectedSeason, ep.episode_number);
          const isAvailable = epStatus.isReleased;

          return (
            <a
              key={ep.episode_number}
              href={episodePath(seriesSlug, selectedSeason, ep.episode_number)}
              aria-disabled={!isAvailable || undefined}
              onClick={(e) => {
                if (!isPlainClick(e)) return; // ctrl/cmd/middle click opens the episode page in a new tab
                e.preventDefault();
                if (!isAvailable) return;
                onSelectEpisode(selectedSeason, ep.episode_number);
              }}
              className={`group text-left transition-all ${
                !isAvailable ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
              }`}
            >
              <div className={`relative aspect-video w-full rounded-2xl overflow-hidden bg-[#121218] border transition-all ${
                isPlaying 
                  ? 'border-[#e50938] ring-2 ring-[#e50938]/35' 
                  : !isAvailable
                    ? 'border-white/[0.04]'
                    : 'border-white/[0.07] group-hover:border-white/25'
              }`}>
                <EpisodeThumb src={img(ep.still_path, 500)} fallback={fallbackThumb} alt={ep.name} />
                <div className={`absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20 ${!isAvailable ? 'backdrop-blur-[1px] bg-black/40' : ''}`} />

                {/* Status Badges */}
                {isAvailable ? (
                  <span className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    isPlaying ? 'bg-[#e50938] text-white' : 'bg-black/65 backdrop-blur-sm text-white'
                  }`}>
                    {isPlaying ? '▶ Сейчас' : `Серия ${ep.episode_number}`}
                  </span>
                ) : epStatus.isNext ? (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500 text-black flex items-center gap-1 shadow-md shadow-amber-500/25">
                    <Clock className="w-3 h-3 text-black stroke-[2.5]" /> Следующая • {epStatus.releaseDate}
                  </span>
                ) : (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/80 backdrop-blur-sm text-[#9ca3af] flex items-center gap-1 border border-white/10">
                    <Lock className="w-2.5 h-2.5 text-[#9ca3af]" /> Выйдет {epStatus.releaseDate}
                  </span>
                )}

                {isWatched && !isPlaying && isAvailable && (
                  <span className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500 text-black">
                    <Check className="w-3 h-3 stroke-[3]" /> Просмотрено
                  </span>
                )}

                {!isAvailable && !epStatus.isNext && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/10 backdrop-blur-sm text-[#9ca3af]">
                    Не вышла
                  </span>
                )}

                <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                  {isAvailable && ep.vote_average ? (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-sm text-[10px] font-bold text-white" title="Рейтинг серии на IMDb">
                      <span className="text-[8px] font-black text-[#f5c518] tracking-wider">IMDb</span>
                      <Star className="w-2.5 h-2.5 fill-[#f5c518] text-[#f5c518]" />
                      {Number(ep.vote_average).toFixed(1)}
                    </span>
                  ) : null}
                  {isAvailable && ep.runtime ? (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-sm text-[10px] font-medium text-[#d1d5db]">
                      <Clock className="w-2.5 h-2.5" /> {ep.runtime} мин
                    </span>
                  ) : null}
                  {!isAvailable && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-[10px] font-semibold text-amber-300">
                      📅 {epStatus.fullReleaseDate}
                    </span>
                  )}
                </div>

                {/* Hover action overlay */}
                {isAvailable ? (
                  <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="w-11 h-11 rounded-full bg-[#e50938] grid place-items-center shadow-lg shadow-[#e50938]/40">
                      <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                    </span>
                  </div>
                ) : (
                  <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 backdrop-blur-[1px]">
                    <span className={`px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 ${
                      epStatus.isNext 
                        ? 'bg-amber-500 text-black shadow-amber-500/30' 
                        : 'bg-white/15 text-white/90 border border-white/10'
                    }`}>
                      {epStatus.isNext ? (
                        <><Clock className="w-3.5 h-3.5 stroke-[2.5]" /> Премьера 13 ноября</>
                      ) : (
                        <><Lock className="w-3.5 h-3.5 text-white/60" /> Премьера {epStatus.releaseDate}</>
                      )}
                    </span>
                  </div>
                )}

                {progressPercent > 0 && isAvailable && (
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div className={`h-full ${isWatched ? 'bg-emerald-400' : 'bg-[#e50938]'}`} style={{ width: `${progressPercent}%` }} />
                  </div>
                )}
              </div>

              <h3 className={`mt-2.5 text-sm font-semibold line-clamp-1 transition-colors ${
                isPlaying 
                  ? 'text-[#ff4b72]' 
                  : !isAvailable 
                    ? 'text-[#9ca3af]' 
                    : 'text-white group-hover:text-[#ff4b72]'
              }`}>
                {ep.episode_number}. {ep.name}
              </h3>
              <p className="text-[12px] text-[#8a8d98] line-clamp-2 mt-1 leading-relaxed">
                {ep.overview || 'Описание серии скоро появится.'}
              </p>
              {!isAvailable && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-400/90">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  {epStatus.isNext ? 'Следующая серия — выйдет 13 ноября (пятница)' : `Премьера: ${epStatus.fullReleaseDate}`}
                </div>
              )}
            </a>
          );
        })}
      </div>
    </section>
  );
}
