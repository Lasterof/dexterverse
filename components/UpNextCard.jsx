'use client';

import React from 'react';
import { Play } from 'lucide-react';
import { episodePath, isPlainClick } from '@/lib/seo';
import { EpisodeThumb } from '@/components/EpisodeCard';

/** "Next episode" under the player: a link to that episode's page, a plain click plays it in place. */
export default function UpNextCard({ seriesSlug, episode, fallback = '', onOpen, tight = true }) {
  const season = episode.season_number;
  const number = episode.episode_number;
  return (
    <a
      href={episodePath(seriesSlug, season, number)}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onOpen?.(season, number);
      }}
      className={`group w-full ${tight ? 'sm:-mt-6' : ''} mb-12 flex items-center gap-3 sm:gap-5 p-2.5 sm:p-3 rounded-2xl bg-surface border border-white/[0.07] hover:border-blood/60 transition-colors`}
    >
      <div className="relative w-28 sm:w-44 aspect-video shrink-0 rounded-xl overflow-hidden bg-surface-2">
        <EpisodeThumb key={episode.still_path || fallback} src={episode.still_path} fallback={fallback} width={400} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-blood-text">
          Следующая серия · {season}×{String(number).padStart(2, '0')}
        </div>
        <div className="text-[15px] sm:text-base font-semibold text-white line-clamp-1 mt-0.5">{episode.name}</div>
        {episode.overview && <p className="max-sm:hidden text-[13px] text-muted line-clamp-1 mt-0.5">{episode.overview}</p>}
      </div>
      <span className="dx-cta shrink-0 w-11 h-11 sm:w-auto sm:px-5 rounded-full sm:rounded-xl grid sm:flex place-items-center items-center gap-2 text-sm font-bold" aria-hidden="true">
        <Play className="w-4 h-4 fill-white" />
        <span className="max-sm:hidden">Смотреть</span>
      </span>
    </a>
  );
}
