'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ListVideo, Search, Heart, Trophy, EyeOff, X } from 'lucide-react';
import { searchEpisodes } from '@/lib/search';
import { setEpisodeWatched } from '@/lib/watchHistory';
import { toggleFavorite, favKey } from '@/lib/favorites';
import { useProgressMap, useFavoriteEpisodes } from '@/lib/useStored';
import { getEpisodeStatus, RELEASE_SCHEDULE } from '@/lib/voices';
import { useEpisodeSchedule } from '@/lib/useSchedule';
import { episodePath, isPlainClick } from '@/lib/seo';
import { toast } from '@/components/Toaster';
import EpisodeCard, { EpisodeThumb } from '@/components/EpisodeCard';

const BEST_COUNT = 12;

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
  useEpisodeSchedule();
  const progressMap = useProgressMap();
  const favorites = useFavoriteEpisodes();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | unwatched | favorites | best
  const tabsRef = useRef(null);
  const searchRef = useRef(null);

  const searching = query.trim().length >= 2;
  const results = useMemo(() => (searching ? searchEpisodes(allSeries, query) : []), [allSeries, query, searching]);

  // "/" focuses the episode search from anywhere on the page (not while typing or inside the player)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (!searchRef.current) return;
      e.preventDefault();
      searchRef.current.focus();
      searchRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // keep the active season tab in view on phones
  useEffect(() => {
    const box = tabsRef.current;
    const el = box?.querySelector('[aria-current="true"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [selectedSeason]);

  const seasonNumbers = Array.from({ length: totalSeasons }, (_, i) => i + 1);
  const currentEpisodes = seasons[selectedSeason] || [];
  const everyEpisode = useMemo(() => Object.values(seasons).flat(), [seasons]);
  const statusOf = (ep) => getEpisodeStatus(seriesSlug, ep.season_number, ep.episode_number);
  const progOf = (ep) => progressMap[`${seriesSlug}_s${ep.season_number}_e${ep.episode_number}`];
  const isFav = (ep) => favorites.includes(favKey(seriesSlug, ep.season_number, ep.episode_number));
  const favoritesHere = everyEpisode.filter(isFav).length;

  // "Лучшие" and "Избранное" look across all seasons of this series; the other filters stay inside the open season.
  const crossSeason = filter === 'best' || filter === 'favorites';
  const shownEpisodes =
    filter === 'best'
      ? everyEpisode
          .filter((ep) => ep.vote_average && statusOf(ep).isReleased)
          .sort((a, b) => b.vote_average - a.vote_average)
          .slice(0, BEST_COUNT)
      : filter === 'favorites'
        ? everyEpisode.filter(isFav)
        : filter === 'unwatched'
          ? currentEpisodes.filter((ep) => !progOf(ep)?.isCompleted)
          : currentEpisodes;

  const watchedInSeason = (s) => (seasons[s] || []).filter((ep) => progOf(ep)?.isCompleted).length;
  const seasonWatched = watchedInSeason(selectedSeason);

  const FILTERS = [
    { id: 'all', label: 'Все серии' },
    { id: 'unwatched', label: 'Не просмотрено', Icon: EyeOff },
    { id: 'favorites', label: favoritesHere ? `Избранное · ${favoritesHere}` : 'Избранное', Icon: Heart },
    { id: 'best', label: 'Лучшие по IMDb', Icon: Trophy }
  ];
  const emptyText = {
    unwatched: 'В этом сезоне всё просмотрено.',
    favorites: 'Пока пусто. Нажмите на сердце на карточке серии, чтобы сохранить её здесь.',
    best: 'Для этого сериала пока нет оценок серий.'
  }[filter];

  const heading =
    filter === 'best' ? `Лучшие серии по рейтингу IMDb` :
    filter === 'favorites' ? 'Избранные серии' :
    `${selectedSeason} сезон · ${currentEpisodes.length} серий${seasonWatched ? ` · просмотрено ${seasonWatched}` : ''}`;

  return (
    <section className="w-full mb-12" aria-labelledby="episodes-title">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon" aria-hidden="true"><ListVideo className="w-4 h-4" /></span>
          <div>
            <h2 id="episodes-title" className="text-white">Сезоны и серии</h2>
            <p className="text-[13px] text-muted" aria-live="polite">{heading}</p>
          </div>
        </div>

        {totalSeasons > 1 && (
          <nav ref={tabsRef} aria-label="Сезоны" className="flex items-center gap-1 p-1 rounded-xl bg-surface border border-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
            {seasonNumbers.map((s) => {
              const isSelected = selectedSeason === s && !crossSeason;
              const total = (seasons[s] || []).length;
              const done = total > 0 && watchedInSeason(s) === total;
              const airing = Boolean(RELEASE_SCHEDULE[seriesSlug]?.[s]);
              return (
                <a
                  key={s}
                  href={episodePath(seriesSlug, s, 1)}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={(e) => {
                    if (!isPlainClick(e)) return;
                    e.preventDefault();
                    setFilter((f) => (f === 'best' || f === 'favorites' ? 'all' : f));
                    if (selectedSeason !== s) onSelectSeason(s);
                  }}
                  className={`h-9 px-3.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isSelected ? 'bg-white text-black' : 'text-muted hover:text-white'
                  }`}
                >
                  <span>Сезон {s}</span>
                  {done ? (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-600' : 'bg-emerald-400'}`} title="Сезон просмотрен" />
                  ) : airing && !isSelected ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-blood" title="Выходят новые серии" />
                  ) : null}
                  {done && <span className="sr-only">, просмотрен</span>}
                </a>
              );
            })}
          </nav>
        )}
      </div>

      <div className="relative mb-3" role="search">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
        <input
          ref={searchRef}
          id="episode-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }}
          placeholder="Поиск серии: название, сюжет или 3x05"
          aria-label="Поиск по сериям всех сериалов"
          autoComplete="off"
          enterKeyHint="search"
          className="w-full h-12 pl-10 pr-12 rounded-xl bg-surface border border-white/[0.07] focus:border-white/30 outline-none text-base sm:text-[15px] text-white placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); searchRef.current?.focus(); }}
            aria-label="Очистить поиск"
            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 grid place-items-center text-muted hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <kbd className="max-lg:hidden absolute right-3.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/10 text-xs font-semibold text-muted" aria-hidden="true">/</kbd>
        )}
      </div>

      {searching ? (
        <div>
          <p className="text-[13px] text-muted mb-2" role="status">
            {results.length === 0 ? 'Ничего не нашлось. Попробуйте другое слово.' : `Найдено серий: ${results.length}`}
          </p>
          <ul className="space-y-1">
            {results.map((r) => {
              const status = getEpisodeStatus(r.slug, r.season, r.episode);
              return (
                <li key={`${r.slug}-${r.season}-${r.episode}`}>
                  <a
                    href={episodePath(r.slug, r.season, r.episode)}
                    onClick={(e) => {
                      // Same series and released: play in place. Anything else follows the link to that episode's page.
                      if (r.slug === seriesSlug && status.isReleased && isPlainClick(e)) {
                        e.preventDefault();
                        setQuery('');
                        onSelectEpisode(r.season, r.episode);
                      }
                    }}
                    className="group flex gap-3 p-2 rounded-2xl hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="relative w-28 sm:w-36 aspect-video shrink-0 rounded-xl overflow-hidden bg-surface">
                      <EpisodeThumb key={r.still_path || backdropFallback} src={r.still_path} fallback={backdropFallback} width={300} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-muted">
                        {r.seriesName} · {r.season}×{String(r.episode).padStart(2, '0')}
                        {!status.isReleased && <span className="text-amber-300"> · выйдет {status.releaseDate}</span>}
                      </div>
                      <h3 className="text-[15px] font-semibold text-white group-hover:text-blood-text line-clamp-1">{r.name}</h3>
                      <p className="text-[13px] text-muted line-clamp-2 mt-0.5 leading-relaxed">{r.overview}</p>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <>
          <div className="dx-bleed flex gap-2 overflow-x-auto no-scrollbar mb-5" role="group" aria-label="Фильтр серий">
            {FILTERS.map(({ id, label, Icon }) => (
              <button key={id} type="button" className="dx-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
                {label}
              </button>
            ))}
          </div>

          {shownEpisodes.length === 0 && emptyText && (
            <p className="py-10 text-center text-sm text-muted">{emptyText}</p>
          )}

          <div
            key={`${seriesSlug}-${selectedSeason}-${filter}`}
            className="dx-grid-in grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4 min-[480px]:gap-y-6 sm:gap-x-5 sm:gap-y-7"
          >
            {shownEpisodes.map((ep, index) => (
              <EpisodeCard
                key={`${ep.season_number}-${ep.episode_number}`}
                seriesSlug={seriesSlug}
                ep={ep}
                index={index}
                status={statusOf(ep)}
                progress={progOf(ep)}
                isPlaying={selectedSeason === ep.season_number && selectedEpisode === ep.episode_number}
                isFavorite={isFav(ep)}
                showSeason={crossSeason}
                fallbackThumb={backdropFallback}
                onPlay={onSelectEpisode}
                onToggleFavorite={(s, e) => {
                  const on = toggleFavorite(seriesSlug, s, e);
                  toast(on ? 'Серия добавлена в избранное' : 'Серия убрана из избранного');
                }}
                onToggleWatched={(s, e, watched) => {
                  setEpisodeWatched(seriesSlug, s, e, watched);
                  toast(watched ? 'Отмечено как просмотренное' : 'Отметка о просмотре снята');
                }}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
