'use client';

import React, { useState, useEffect } from 'react';
import { Play, Clock, Star, Film, CheckCircle, Check } from 'lucide-react';
import { getAllProgress } from '@/lib/watchHistory';

export default function SeasonEpisodeSelector({
  seriesSlug = 'dexter',
  seasons = {},
  totalSeasons = 8,
  selectedSeason = 1,
  selectedEpisode = 1,
  onSelectEpisode,
  onSelectSeason,
  backdropFallback = ''
}) {
  const [progressMap, setProgressMap] = useState({});

  useEffect(() => {
    setProgressMap(getAllProgress());
    const interval = setInterval(() => {
      setProgressMap(getAllProgress());
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const seasonNumbers = Array.from({ length: totalSeasons }, (_, i) => i + 1);
  const currentEpisodes = seasons[selectedSeason] || [];

  return (
    <div className="w-full mb-10 bg-[#0c0c12] rounded-3xl p-5 sm:p-7 border border-white/[0.08] shadow-2xl">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-white/[0.07]">
        <div>
          <h2 className="text-xl sm:text-2xl font-[900] text-white flex items-center gap-2">
            <Film className="w-5 h-5 text-[#e50938]" />
            Сезоны и серии
          </h2>
          <p className="text-xs text-[#8a8d98] mt-0.5">
            Выберите сезон и серию для мгновенного запуска в плеере
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-white px-3 py-1 rounded-xl bg-white/[0.06] border border-white/10">
            {selectedSeason} сезон · {currentEpisodes.length} серий
          </span>
          <span className="text-xs font-bold text-emerald-400 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            Full HD 1080p
          </span>
        </div>
      </div>

      {/* Season Tabs Row (Scrollable on mobile) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 no-scrollbar">
        {seasonNumbers.map((s) => {
          const isSelected = selectedSeason === s;
          const epCount = seasons[s]?.length || 12;
          return (
            <button
              key={s}
              onClick={() => onSelectSeason(s)}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-r from-[#e50938] to-[#ff2a55] text-white shadow-lg shadow-[#e50938]/30 scale-[1.03]'
                  : 'bg-[#151520] hover:bg-[#1c1c2b] text-[#9aa0a6] hover:text-white border border-white/[0.06]'
              }`}
            >
              <span>{s} Сезон</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                isSelected ? 'bg-black/30 text-white' : 'bg-white/10 text-[#8a8d98]'
              }`}>
                {epCount} сер.
              </span>
            </button>
          );
        })}
      </div>

      {/* Episodes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {currentEpisodes.map((ep) => {
          const isPlaying = selectedSeason === ep.season_number && selectedEpisode === ep.episode_number;
          const thumb = ep.still_path || backdropFallback;
          const progKey = `${seriesSlug}_s${selectedSeason}_e${ep.episode_number}`;
          const prog = progressMap[progKey];
          const isWatched = prog?.isCompleted;
          const progressPercent = prog?.percent || 0;

          return (
            <div
              key={ep.episode_number}
              onClick={() => onSelectEpisode(selectedSeason, ep.episode_number)}
              className={`group rounded-2xl overflow-hidden cursor-pointer transition-all border flex flex-col ${
                isPlaying
                  ? 'bg-[#1a1215] border-[#e50938] ring-2 ring-[#e50938]/40 shadow-xl shadow-[#e50938]/20 scale-[1.02]'
                  : 'bg-[#111119] hover:bg-[#161622] border-white/[0.06] hover:border-white/20'
              }`}
            >
              {/* Thumbnail Container */}
              <div className="relative aspect-video w-full bg-[#181824] overflow-hidden">
                {thumb ? (
                  <img
                    src={thumb}
                    alt={ep.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#8a8d98]">
                    Декстер
                  </div>
                )}

                {/* Dark gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                {/* Playing or Play Icon Indicator */}
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 backdrop-blur-[2px]">
                  <div className="w-11 h-11 rounded-full bg-[#e50938] text-white flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </div>
                </div>

                {/* Episode Badge */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-black tracking-wide ${
                    isPlaying 
                      ? 'bg-[#e50938] text-white' 
                      : 'bg-black/70 backdrop-blur-md text-white border border-white/10'
                  }`}>
                    {ep.episode_number} СЕРИЯ
                  </span>
                  {isPlaying && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500 text-slate-950">
                      <CheckCircle className="w-3 h-3" />
                      Играет
                    </span>
                  )}
                </div>

                {/* Watched Status Badge */}
                {isWatched && !isPlaying && (
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500 text-slate-950 shadow-md">
                    <Check className="w-3 h-3 stroke-[3]" />
                    <span>Просмотрено</span>
                  </div>
                )}

                {/* Runtime & Rating Badges */}
                <div className="absolute bottom-2.5 right-2 flex items-center gap-1.5">
                  {ep.vote_average && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-md text-[10px] font-bold text-[#f5c518] border border-white/10">
                      <Star className="w-2.5 h-2.5 fill-[#f5c518]" />
                      {ep.vote_average}
                    </span>
                  )}
                  <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-md text-[10px] font-medium text-slate-300 border border-white/10">
                    <Clock className="w-2.5 h-2.5" />
                    {ep.runtime} мин
                  </span>
                </div>

                {/* Netflix-style Progress Bar at bottom of thumbnail */}
                {progressPercent > 0 && (
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div 
                      className={`h-full transition-all duration-300 ${isWatched ? 'bg-emerald-400' : 'bg-[#e50938]'}`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Title & Info */}
              <div className="p-3.5 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className={`text-xs sm:text-sm font-bold line-clamp-1 transition-colors ${
                    isPlaying ? 'text-[#ff4b72]' : 'text-white group-hover:text-[#ff2a55]'
                  }`}>
                    {ep.name}
                  </h4>
                  <p className="text-[11px] text-[#8a8d98] line-clamp-2 mt-1.5 leading-relaxed">
                    {ep.overview || 'Смотреть серию онлайн в высоком качестве с чистым звуком.'}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-[10px] text-[#8a8d98]">
                  <span>{ep.air_date ? new Date(ep.air_date).toLocaleDateString('ru-RU') : 'Showtime'}</span>
                  <span className={`font-semibold ${isPlaying ? 'text-[#ff4b72]' : 'group-hover:text-white'}`}>
                    {isPlaying ? '▶ Текущая серия' : 'Включить'}
                  </span>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
