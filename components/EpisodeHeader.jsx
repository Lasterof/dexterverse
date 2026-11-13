'use client';

import React from 'react';
import { Heart, Check, Share2, Star, ChevronRight } from 'lucide-react';
import { pathForSeries, episodePath, inPageClick } from '@/lib/seo';
import { toggleFavorite, favKey } from '@/lib/favorites';
import { setEpisodeWatched } from '@/lib/watchHistory';
import { useFavoriteEpisodes, useProgressMap } from '@/lib/useStored';
import { formatReleaseDate, getEpisodeStatus } from '@/lib/voices';
import { useEpisodeSchedule } from '@/lib/useSchedule';
import { toast } from '@/components/Toaster';

const action = 'h-11 px-4 rounded-xl border text-[13px] font-semibold flex items-center gap-2 cursor-pointer transition-colors';
const actionOff = 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white';

/** Where you are: site › series › season. The last item is the page itself. */
export function EpisodeBreadcrumbs({ series, seriesSlug, season, episode, onSelectSeries, onSelectSeason }) {
  const sep = <ChevronRight className="w-3.5 h-3.5 text-dim shrink-0" aria-hidden="true" />;
  const link = 'text-muted hover:text-white transition-colors whitespace-nowrap';
  return (
    <nav aria-label="Навигационная цепочка" className="w-full -order-2 mb-3 sm:mb-4 max-sm:mt-1">
      <ol className="flex items-center gap-1.5 text-[13px] overflow-x-auto no-scrollbar">
        <li><a href={pathForSeries('dexter')} onClick={inPageClick(() => onSelectSeries('dexter'))} className={link}>DexterVerse</a></li>
        {sep}
        <li><a href={pathForSeries(seriesSlug)} onClick={inPageClick(() => onSelectSeries(seriesSlug))} className={link}>{series.name}</a></li>
        {sep}
        <li><a href={episodePath(seriesSlug, season, 1)} onClick={inPageClick(() => onSelectSeason(season))} className={link}>{season} сезон</a></li>
        {sep}
        <li aria-current="page" className="text-white font-semibold whitespace-nowrap">{episode} серия</li>
      </ol>
    </nav>
  );
}

/** Title, facts and actions of the episode on its own page, right under the player. */
export default function EpisodeHeader({ series, seriesSlug, season, episode, data }) {
  useEpisodeSchedule();
  const favorite = useFavoriteEpisodes().includes(favKey(seriesSlug, season, episode));
  const watched = Boolean(useProgressMap()[`${seriesSlug}_s${season}_e${episode}`]?.isCompleted);
  const aired = data?.air_date ? formatReleaseDate(data.air_date).full : '';
  // Nothing to rate, tick or keep before the episode is out
  const released = getEpisodeStatus(seriesSlug, season, episode).isReleased;

  const share = async () => {
    const url = window.location.origin + episodePath(seriesSlug, season, episode);
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('Ссылка на серию скопирована');
    } catch {}
  };

  return (
    <section className="w-full mb-8 sm:-mt-5" aria-labelledby="episode-title">
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 id="episode-title" className="font-display text-[32px] sm:text-[44px] leading-[1.05] text-white [text-wrap:balance]">
            {series.name} — {season} сезон, {episode} серия
            {data?.name ? <span className="text-blood-text"> «{data.name}»</span> : null}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
            {aired && <span>Премьера: {aired}</span>}
            {data?.runtime ? <span>· {data.runtime} мин</span> : null}
            {released && data?.vote_average ? (
              <span className="flex items-center gap-1 text-imdb font-semibold" title="Рейтинг серии на IMDb">
                · <Star className="w-3.5 h-3.5 fill-imdb" aria-hidden="true" /> IMDb {Number(data.vote_average).toFixed(1)}
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {released && (
          <>
          <button
            type="button"
            aria-pressed={favorite}
            onClick={() => toast(toggleFavorite(seriesSlug, season, episode) ? 'Серия добавлена в избранное' : 'Серия убрана из избранного')}
            className={`${action} ${favorite ? 'bg-blood/20 border-blood/60 text-white' : actionOff}`}
          >
            <Heart className={`w-4 h-4 ${favorite ? 'fill-blood-text text-blood-text' : ''}`} aria-hidden="true" />
            {favorite ? 'В избранном' : 'В избранное'}
          </button>
          <button
            type="button"
            aria-pressed={watched}
            onClick={() => {
              setEpisodeWatched(seriesSlug, season, episode, !watched);
              toast(!watched ? 'Отмечено как просмотренное' : 'Отметка о просмотре снята');
            }}
            className={`${action} ${watched ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200' : actionOff}`}
          >
            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            {watched ? 'Просмотрено' : 'Отметить просмотренной'}
          </button>
          </>
          )}
          <button type="button" onClick={share} className={`${action} ${actionOff}`}>
            <Share2 className="w-4 h-4" aria-hidden="true" />
            Поделиться
          </button>
        </div>
      </div>

      {data?.overview && <p className="mt-4 max-w-3xl text-[15px] text-body leading-relaxed">{data.overview}</p>}
    </section>
  );
}
