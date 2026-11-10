'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Clock, Star, Check, Lock, Heart } from 'lucide-react';
import { episodePath, isPlainClick } from '@/lib/seo';
import { img } from '@/lib/img';

/** A still with a shimmer while it loads and a quiet placeholder if it never does. */
export function EpisodeThumb({ src, fallback, alt = '', width = 500 }) {
  // Callers give this component a key per image, so a new image starts from a clean state
  const [current, setCurrent] = useState(src || fallback);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);
  // a cached image can finish before React attaches onLoad
  useEffect(() => { if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) setLoaded(true); }, [current]);

  if (!current) {
    return <div className="absolute inset-0 grid place-items-center font-display text-2xl tracking-widest text-white/15" aria-hidden="true">DEXTER</div>;
  }
  return (
    <>
      {!loaded && <div className="absolute inset-0 dx-skeleton" aria-hidden="true" />}
      <img
        ref={imgRef}
        src={img(current, width)}
        srcSet={`${img(current, width)} 1x, ${img(current, width * 2)} 2x`}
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

const badge = 'px-2 py-0.5 rounded-md text-xs font-bold';

/**
 * One episode in the grid. The card is a real link (new tab, crawlers), a plain click plays in place.
 * The favourite and watched buttons sit outside the link, so they are separate tab stops.
 */
export default function EpisodeCard({
  seriesSlug,
  ep,
  status,
  progress,
  isPlaying = false,
  isFavorite = false,
  showSeason = false,
  fallbackThumb = '',
  index = 0,
  onPlay,
  onToggleFavorite,
  onToggleWatched
}) {
  const season = ep.season_number;
  const number = ep.episode_number;
  const available = status.isReleased;
  const watched = Boolean(progress?.isCompleted);
  const percent = progress?.percent || 0;
  const label = showSeason ? `С${season} · Серия ${number}` : `Серия ${number}`;

  return (
    <article className="dx-card group relative" style={{ '--i': Math.min(index, 11) }}>
      <a
        href={episodePath(seriesSlug, season, number)}
        aria-disabled={!available || undefined}
        aria-current={isPlaying ? 'true' : undefined}
        onClick={(e) => {
          if (!isPlainClick(e)) return; // ctrl/cmd/middle click opens the episode page in a new tab
          e.preventDefault();
          if (available) onPlay?.(season, number);
        }}
        className={`flex gap-3 min-[480px]:block text-left rounded-2xl ${available ? 'cursor-pointer' : 'cursor-not-allowed'}`}
      >
        {/* Phones: a compact row, still on the left. From 480px: a card, still on top. */}
        <div className={`relative aspect-video w-[44%] shrink-0 self-start min-[480px]:w-full rounded-xl min-[480px]:rounded-2xl overflow-hidden bg-surface border transition-colors ${
          isPlaying ? 'border-blood ring-2 ring-blood/35' : available ? 'border-white/[0.07] group-hover:border-white/25' : 'border-white/[0.04]'
        }`}>
          <EpisodeThumb key={ep.still_path || fallbackThumb} src={ep.still_path} fallback={fallbackThumb} />
          <div className={`absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 ${available ? '' : 'bg-black/45'}`} />

          {available ? (
            <span className={`absolute left-1.5 bottom-2 min-[480px]:bottom-auto min-[480px]:top-2.5 min-[480px]:left-2.5 ${badge} ${isPlaying ? 'bg-blood text-white' : 'bg-black/70 text-white max-[479px]:hidden'}`}>
              {isPlaying ? '▶ Сейчас' : label}
            </span>
          ) : status.isNext ? (
            <span className={`absolute top-1.5 left-1.5 min-[480px]:top-2.5 min-[480px]:left-2.5 ${badge} bg-amber-400 text-black flex items-center gap-1`}>
              <Clock className="w-3 h-3 stroke-[2.5]" aria-hidden="true" /> <span className="max-[479px]:hidden">Следующая ·</span> {status.releaseDate}
            </span>
          ) : (
            <span className={`absolute top-1.5 left-1.5 min-[480px]:top-2.5 min-[480px]:left-2.5 ${badge} bg-black/80 text-soft flex items-center gap-1 border border-white/10`}>
              <Lock className="w-3 h-3" aria-hidden="true" /> {status.releaseDate}
            </span>
          )}

          {available && (
            <div className="max-[479px]:hidden absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
              {ep.vote_average ? (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-xs font-bold text-white" title="Рейтинг серии на IMDb">
                  <span className="text-[10px] font-black text-imdb tracking-wider" aria-hidden="true">IMDb</span>
                  <Star className="w-3 h-3 fill-imdb text-imdb" aria-hidden="true" />
                  <span className="sr-only">Рейтинг IMDb</span>
                  {Number(ep.vote_average).toFixed(1)}
                </span>
              ) : null}
              {ep.runtime ? (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-xs font-medium text-soft">
                  <Clock className="w-3 h-3" aria-hidden="true" /> {ep.runtime} мин
                </span>
              ) : null}
            </div>
          )}

          {available && (
            <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" aria-hidden="true">
              <span className="w-12 h-12 rounded-full bg-blood grid place-items-center shadow-lg shadow-blood/40 scale-75 group-hover:scale-100 transition-transform duration-300">
                <Play className="w-5 h-5 fill-white text-white ml-0.5" />
              </span>
            </div>
          )}

          {percent > 0 && available && (
            <div
              className="absolute bottom-0 inset-x-0 h-1 bg-white/20"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label={watched ? 'Просмотрено' : `Просмотрено ${percent}%`}
            >
              <div className={`h-full ${watched ? 'bg-emerald-400' : 'bg-blood'}`} style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className={`min-[480px]:mt-2.5 text-[15px] font-semibold leading-snug line-clamp-2 min-[480px]:line-clamp-1 transition-colors ${
            isPlaying ? 'text-blood-text' : available ? 'text-white group-hover:text-blood-text' : 'text-muted'
          }`}>
            {number}. {ep.name}
          </h3>
          {available && (ep.runtime || ep.vote_average) ? (
            <p className="min-[480px]:hidden mt-0.5 text-xs text-muted">
              {showSeason ? `${season} сезон · ` : ''}{ep.runtime ? `${ep.runtime} мин` : ''}
              {ep.runtime && ep.vote_average ? ' · ' : ''}
              {ep.vote_average ? <span className="text-imdb font-semibold">IMDb {Number(ep.vote_average).toFixed(1)}</span> : null}
            </p>
          ) : null}
          <p className="text-[13px] text-muted line-clamp-2 mt-1 leading-snug min-[480px]:leading-relaxed">
            {ep.overview || 'Описание серии скоро появится.'}
          </p>
          {!available && (
            <p className="mt-1.5 text-xs font-medium text-amber-300">
              {status.isNext ? 'Следующая серия' : 'Премьера'}: {status.fullReleaseDate}
            </p>
          )}
        </div>
      </a>

      {/* Actions over the still. Always visible on touch screens, on hover or focus with a mouse. */}
      {available && (
        <div className="absolute top-1 left-[calc(44%-78px)] min-[480px]:top-1.5 min-[480px]:left-auto min-[480px]:right-1.5 flex items-center gap-1">
          <button
            type="button"
            aria-pressed={watched}
            aria-label={`${watched ? 'Снять отметку «просмотрено»' : 'Отметить просмотренной'}: ${label}`}
            title={watched ? 'Просмотрено — снять отметку' : 'Отметить просмотренной'}
            onClick={() => onToggleWatched?.(season, number, !watched)}
            className={`w-[34px] h-[34px] min-[480px]:w-9 min-[480px]:h-9 rounded-full grid place-items-center transition-[opacity,background-color,transform] cursor-pointer active:scale-90 ${
              watched
                ? 'bg-emerald-500 text-black'
                : 'bg-black/65 text-white hover:bg-black/85 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={`${isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}: ${label}`}
            title={isFavorite ? 'В избранном' : 'В избранное'}
            onClick={() => onToggleFavorite?.(season, number)}
            className={`w-[34px] h-[34px] min-[480px]:w-9 min-[480px]:h-9 rounded-full grid place-items-center transition-[opacity,background-color,transform] cursor-pointer active:scale-90 ${
              isFavorite
                ? 'bg-blood text-white'
                : 'bg-black/65 text-white hover:bg-black/85 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        </div>
      )}
    </article>
  );
}
