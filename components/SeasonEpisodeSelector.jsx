'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Play, Clock, Star, Check, ListVideo, Lock, Search, Heart, Trophy, EyeOff } from 'lucide-react';
import { getFavorites, toggleFavorite, favKey, FAV_EVENT } from '@/lib/favorites';
import { toast } from '@/components/Toaster';
import { searchEpisodes } from '@/lib/search';
import { getAllProgress } from '@/lib/watchHistory';
import { img } from '@/lib/img';
import { isSeasonReleased, getEpisodeStatus } from '@/lib/voices';
import { episodePath, isPlainClick } from '@/lib/seo';


function EpisodeThumb({ src, fallback, alt }) {
  const [current, setCurrent] = useState(src || fallback);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);
  useEffect(() => { setCurrent(src || fallback); setLoaded(false); }, [src, fallback]);
  // a cached image can finish before React attaches onLoad
  useEffect(() => { if (imgRef.current?.complete) setLoaded(true); }, [current]);
  if (!current) {
    return <div className="w-full h-full grid place-items-center text-xs text-[#8a8a94] font-bold">DEXTER</div>;
  }
  return (
    <>
      {!loaded && <div className="absolute inset-0 dx-skeleton" aria-hidden="true" />}
      <img
        ref={imgRef}
        src={current}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setCurrent(current !== fallback ? fallback : '')}
        className={`w-full h-full object-cover transition-[transform,opacity] duration-500 group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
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

  // "/" focuses the episode search from anywhere on the page (not while typing or inside the player)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const input = document.getElementById('episode-search');
      if (!input) return;
      e.preventDefault();
      input.focus();
      input.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [filter, setFilter] = useState('all'); // all | unwatched | favorites | best
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    const read = () => setFavorites(getFavorites());
    read();
    window.addEventListener(FAV_EVENT, read);
    return () => window.removeEventListener(FAV_EVENT, read);
  }, []);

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
  const isFav = (ep) => favorites.includes(favKey(seriesSlug, ep.season_number, ep.episode_number));
  const progOf = (ep) => progressMap[`${seriesSlug}_s${ep.season_number}_e${ep.episode_number}`];
  const everyEpisode = Object.values(seasons).flat();
  // "Лучшие" and "Избранное" look across all seasons of this series; the other filters stay inside the open season.
  const crossSeason = filter === 'best' || filter === 'favorites';
  const shownEpisodes =
    filter === 'best'
      ? everyEpisode
          .filter((ep) => ep.vote_average && getEpisodeStatus(seriesSlug, ep.season_number, ep.episode_number).isReleased)
          .sort((a, b) => b.vote_average - a.vote_average)
          .slice(0, 12)
      : filter === 'favorites'
        ? everyEpisode.filter(isFav)
        : filter === 'unwatched'
          ? currentEpisodes.filter((ep) => !progOf(ep)?.isCompleted)
          : currentEpisodes;
  const FILTERS = [
    { id: 'all', label: 'Все серии' },
    { id: 'unwatched', label: 'Не просмотрено', Icon: EyeOff },
    { id: 'favorites', label: favorites.length ? `Избранное · ${favorites.length}` : 'Избранное', Icon: Heart },
    { id: 'best', label: 'Лучшие по IMDb', Icon: Trophy }
  ];
  const emptyText = {
    unwatched: 'В этом сезоне всё просмотрено.',
    favorites: 'Пока пусто. Нажмите на сердце на карточке серии, чтобы сохранить её здесь.',
    best: 'Для этого сериала пока нет оценок серий.'
  }[filter];
  const fallbackThumb = img(backdropFallback, 500);

  return (
    <section className="w-full mb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon"><ListVideo className="w-4 h-4" /></span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">Сезоны и серии</h2>
            <p className="text-xs text-[#a3a3ad]">{selectedSeason} сезон · {currentEpisodes.length} серий</p>
          </div>
        </div>

        {totalSeasons > 1 && (
          <div ref={tabsRef} className="flex items-center gap-1 p-1 rounded-xl bg-[#151518] border border-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
            {seasonNumbers.map((s) => {
              const isSelected = selectedSeason === s;
              return (
                <a
                  key={s}
                  href={episodePath(seriesSlug, s, 1)}
                  data-active={isSelected}
                  onClick={(e) => { if (isPlainClick(e)) { e.preventDefault(); onSelectSeason(s); } }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected ? 'bg-white text-black' : 'text-[#a3a3ad] hover:text-white'
                  }`}
                >
                  <span>Сезон {s}</span>
                  {seriesSlug === 'resurrection' && s === 2 && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#c8102e]" />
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
              <div className="text-[11px] text-[#a3a3ad]">Серии находятся в производстве. Вы можете посмотреть доступный 2 сезон прямо сейчас.</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectSeason(2)}
            className="px-3.5 py-1.5 rounded-lg bg-[#c8102e] text-white text-xs font-bold self-start sm:self-auto hover:bg-[#ff1e4d] transition-all cursor-pointer whitespace-nowrap shadow-md shadow-[#c8102e]/30"
          >
            Смотреть 2 сезон ▶
          </button>
        </div>
      )}

      <div className="relative mb-3">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#a3a3ad] pointer-events-none" />
        <input
          id="episode-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск серии: название, сюжет или 3x05"
          onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }}
          aria-label="Поиск по сериям всех сериалов"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#151518] border border-white/[0.07] focus:border-white/25 outline-none text-base sm:text-sm text-white placeholder:text-[#a3a3ad]"
        />
      </div>

      <div className={`flex gap-2 overflow-x-auto no-scrollbar -mx-[var(--page-edge)] px-[var(--page-edge)] sm:mx-0 sm:px-0 mb-5 ${searching ? 'hidden' : ''}`} role="group" aria-label="Фильтр серий">
        {FILTERS.map(({ id, label, Icon }) => (
          <button key={id} type="button" className="dx-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {Icon && <Icon className="w-3.5 h-3.5" />}
            {label}
          </button>
        ))}
      </div>

      {!searching && shownEpisodes.length === 0 && emptyText && (
        <p className="py-10 text-center text-sm text-[#a3a3ad]">{emptyText}</p>
      )}

      {searching && (
        <div className="space-y-1">
          {results.length === 0 && <p className="py-6 text-center text-sm text-[#a3a3ad]">Ничего не нашлось. Попробуйте другое слово.</p>}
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
                <div className="w-28 sm:w-36 aspect-video shrink-0 rounded-xl overflow-hidden bg-[#151518]">
                  <EpisodeThumb src={img(r.still_path, 300)} fallback={fallbackThumb} alt="" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#a3a3ad]">
                    {r.seriesName} · {r.season}×{String(r.episode).padStart(2, '0')}
                    {!status.isReleased && <span className="text-amber-400"> · Выйдет {status.releaseDate}</span>}
                  </div>
                  <h3 className="text-sm font-semibold text-white group-hover:text-[#ff4b72] line-clamp-1">{r.name}</h3>
                  <p className="text-[12px] text-[#a3a3ad] line-clamp-2 mt-0.5 leading-relaxed">{r.overview}</p>
                </div>
              </a>
            );
          })}
        </div>
      )}

      <div key={`${seriesSlug}-${selectedSeason}-${filter}`} className={`dx-grid-in grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 sm:gap-x-5 sm:gap-y-7 ${searching ? 'hidden' : ''}`}>
        {shownEpisodes.map((ep, index) => {
          const epSeason = ep.season_number;
          const fav = isFav(ep);
          const isPlaying = selectedSeason === epSeason && selectedEpisode === ep.episode_number;
          const prog = progOf(ep);
          const isWatched = prog?.isCompleted;
          const progressPercent = prog?.percent || 0;
          const epStatus = getEpisodeStatus(seriesSlug, epSeason, ep.episode_number);
          const isAvailable = epStatus.isReleased;

          return (
            <a
              key={`${epSeason}-${ep.episode_number}`}
              style={{ '--i': Math.min(index, 11) }}
              href={episodePath(seriesSlug, epSeason, ep.episode_number)}
              aria-disabled={!isAvailable || undefined}
              onClick={(e) => {
                if (!isPlainClick(e)) return; // ctrl/cmd/middle click opens the episode page in a new tab
                e.preventDefault();
                if (!isAvailable) return;
                onSelectEpisode(epSeason, ep.episode_number);
              }}
              className={`dx-card group text-left ${
                !isAvailable ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
              }`}
            >
              <div className={`relative aspect-video w-full rounded-2xl overflow-hidden bg-[#151518] border transition-all ${
                isPlaying 
                  ? 'border-[#c8102e] ring-2 ring-[#c8102e]/35' 
                  : !isAvailable
                    ? 'border-white/[0.04]'
                    : 'border-white/[0.07] group-hover:border-white/25'
              }`}>
                <EpisodeThumb src={img(ep.still_path, 500)} fallback={fallbackThumb} alt={ep.name} />
                <div className={`absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20 ${!isAvailable ? 'backdrop-blur-[1px] bg-black/40' : ''}`} />

                {/* Status Badges */}
                {isAvailable ? (
                  <span className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    isPlaying ? 'bg-[#c8102e] text-white' : 'bg-black/65 backdrop-blur-sm text-white'
                  }`}>
                    {isPlaying ? '▶ Сейчас' : crossSeason ? `С${epSeason} · Серия ${ep.episode_number}` : `Серия ${ep.episode_number}`}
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

                {isAvailable && (
                  <button
                    type="button"
                    aria-pressed={fav}
                    aria-label={fav ? 'Убрать из избранного' : 'Добавить в избранное'}
                    title={fav ? 'В избранном' : 'В избранное'}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const now = toggleFavorite(seriesSlug, epSeason, ep.episode_number);
                      toast(now ? 'Серия добавлена в избранное' : 'Серия убрана из избранного');
                    }}
                    className={`absolute z-10 top-1.5 right-1.5 w-9 h-9 rounded-full grid place-items-center backdrop-blur-sm transition-all cursor-pointer active:scale-90 ${
                      fav
                        ? 'bg-[#c8102e] text-white opacity-100'
                        : 'bg-black/60 text-white hover:bg-black/80 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                  </button>
                )}

                {isWatched && !isPlaying && isAvailable && (
                  <span className="absolute top-2.5 right-12 flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500 text-black">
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
                  <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <span className="w-11 h-11 rounded-full bg-[#c8102e] scale-75 group-hover:scale-100 transition-transform duration-300 grid place-items-center shadow-lg shadow-[#c8102e]/40">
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
                        <><Clock className="w-3.5 h-3.5 stroke-[2.5]" /> Премьера {epStatus.releaseDate}</>
                      ) : (
                        <><Lock className="w-3.5 h-3.5 text-white/60" /> Премьера {epStatus.releaseDate}</>
                      )}
                    </span>
                  </div>
                )}

                {progressPercent > 0 && isAvailable && (
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div className={`h-full ${isWatched ? 'bg-emerald-400' : 'bg-[#c8102e]'}`} style={{ width: `${progressPercent}%` }} />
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
              <p className="text-[12px] text-[#a3a3ad] line-clamp-2 mt-1 leading-relaxed">
                {ep.overview || 'Описание серии скоро появится.'}
              </p>
              {!isAvailable && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-400/90">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  {epStatus.isNext ? `Следующая серия — выйдет ${epStatus.fullReleaseDate}` : `Премьера: ${epStatus.fullReleaseDate}`}
                </div>
              )}
            </a>
          );
        })}
      </div>
    </section>
  );
}
