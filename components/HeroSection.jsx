'use client';

import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Bookmark, 
  Share2, 
  Star, 
  ShieldCheck, 
  Layers, 
  Sparkles, 
  Check, 
  Film,
  RotateCw
} from 'lucide-react';
import { getLastWatched, formatTime } from '@/lib/watchHistory';

export default function HeroSection({ series, onWatchClick, onContinueWatching }) {
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [lastWatched, setLastWatched] = useState(null);

  useEffect(() => {
    setLastWatched(getLastWatched());
    const interval = setInterval(() => {
      setLastWatched(getLastWatched());
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  if (!series) return null;

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const castNames = (series.cast || []).slice(0, 8).map(c => c.name).join(', ');

  return (
    <div className="relative w-full mb-10">
      
      {/* Atmospheric Cinematic Backdrop Glow Header */}
      <div className="absolute -top-6 left-0 right-0 h-[280px] sm:h-[420px] md:h-[520px] overflow-hidden pointer-events-none -z-10 rounded-3xl">
        {series.backdropPath && (
          <img
            src={series.backdropPath}
            alt={series.name}
            className="w-full h-full object-cover object-top opacity-35 filter blur-[1px]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#07070a]/80 to-[#07070a]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07070a] via-transparent to-[#07070a]/70" />
      </div>

      {/* Main Hero Details Row */}
      <div className="relative z-10 pt-2 sm:pt-6 w-full max-w-full">
        <div className="flex flex-col md:flex-row gap-6 lg:gap-8 items-start w-full">
          
          {/* Left Column: Poster & CTA Action Buttons */}
          <div className="w-52 sm:w-64 md:w-72 shrink-0 mx-auto md:mx-0 space-y-3">
            <div className="aspect-[2/3] rounded-[22px] overflow-hidden shadow-2xl border-2 border-white/10 bg-[#0f0f15] relative group">
              {series.posterPath ? (
                <img
                  src={series.posterPath}
                  alt={series.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#151520] text-[#8a8d98]">
                  Нет постера
                </div>
              )}
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-[11px] font-black tracking-wider text-rose-400 border border-rose-500/30">
                18+
              </div>
            </div>

            {/* Быстрое продолжение просмотра (если есть история) */}
            {lastWatched && (
              <button
                onClick={() => onContinueWatching && onContinueWatching(lastWatched.seriesSlug, lastWatched.season, lastWatched.episode)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#1c1117] hover:bg-[#26151f] border border-[#e50938]/50 text-white font-[800] text-xs flex flex-col items-center justify-center gap-1 shadow-lg shadow-[#e50938]/15 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 text-[#ff4d6d]">
                  <RotateCw className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" />
                  <span className="uppercase tracking-wider font-black text-[10px]">Продолжить просмотр</span>
                </div>
                <div className="text-white text-xs truncate max-w-full font-bold">
                  {lastWatched.season} сезон, {lastWatched.episode} серия ({formatTime(lastWatched.currentTime)})
                </div>
              </button>
            )}

            {/* Смотреть онлайн (Smooth scroll down to player) */}
            <button
              onClick={onWatchClick}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#e50938] via-[#d00832] to-[#b0062a] hover:from-[#ff1a4a] hover:to-[#e50938] text-white font-[800] text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#e50938]/35 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{lastWatched ? 'К плееру' : 'Смотреть онлайн'}</span>
            </button>

            {/* Extra Actions Row */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBookmarked(!bookmarked)}
                className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  bookmarked
                    ? 'bg-[#e50938]/20 border-[#e50938] text-[#ff4b72]'
                    : 'bg-white/[0.05] hover:bg-white/[0.09] border-white/10 text-[#d1d5db]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-[#e50938] text-[#e50938]' : ''}`} />
                <span>{bookmarked ? 'В закладках' : 'В закладки'}</span>
              </button>

              <button
                onClick={handleShare}
                className="py-2.5 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-[#d1d5db] hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                title="Поделиться ссылкой"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copied ? 'Скопировано!' : 'Поделиться'}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Title, Badges, Specs Card, Synopsis */}
          <div className="flex-1 min-w-0 w-full">
            
            {/* Title */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[#e50938]/20 text-[#ff4b72] border border-[#e50938]/30">
                  {series.status || 'Франшиза'}
                </span>
                <span className="text-xs text-[#8a8d98]">Шоураннер: Джеймс Манос-мл. / Клайд Филлипс</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-[900] text-white leading-tight tracking-tight break-words">
                {series.name}
              </h1>

              {series.originalName && (
                <p className="text-base sm:text-lg text-[#8a8d98] font-medium">
                  {series.originalName} ({series.year})
                </p>
              )}
            </div>

            {/* Badges row right under title */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <div className="flex items-center gap-1.5 bg-[#f5c518] text-slate-950 px-2.5 py-1 rounded-lg text-xs font-black shadow-md shrink-0">
                <span className="text-[10px] font-black uppercase tracking-tight">IMDb</span>
                <span>{series.rating || '8.7'}</span>
              </div>

              <div className="flex items-center gap-1 bg-[#ff6b00]/15 text-[#ff8833] border border-[#ff6b00]/30 px-2.5 py-1 rounded-lg text-xs font-bold shrink-0">
                <span className="text-[10px] font-bold">КП</span>
                <span>8.4</span>
              </div>

              <span className="px-2.5 py-1 text-xs font-black uppercase tracking-wider rounded-lg shadow-md shrink-0 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Full HD 1080p
              </span>

              <span className="px-2.5 py-1 text-xs font-semibold bg-white/5 text-[#d1d5db] border border-white/10 rounded-lg shrink-0">
                {series.numberOfSeasons} {series.numberOfSeasons === 1 ? 'сезон' : series.numberOfSeasons < 5 ? 'сезона' : 'сезонов'}
                {series.totalEpisodes ? ` (${series.totalEpisodes} серий)` : ''}
              </span>

              <span className="px-2.5 py-1 text-xs font-semibold bg-[#e50938]/15 text-[#ff6b8b] border border-[#e50938]/30 rounded-lg shrink-0">
                LostFilm, HDRezka, Англ + Субтитры
              </span>
            </div>

            {/* Sub-header Line: Orig Title, Year, Duration, Countries, Genres */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-3 text-xs sm:text-sm text-[#8a8d98] font-medium leading-relaxed">
              <span>США (Showtime)</span>
              <span>•</span>
              <span>{series.numberOfSeasons} {series.numberOfSeasons === 1 ? 'сезон' : series.numberOfSeasons < 5 ? 'сезона' : 'сезонов'}</span>
              <span>•</span>
              <span>52 мин / серия</span>
              <span>•</span>
              <span className="text-[#ff4b72] font-semibold">
                {(series.genres || ['Криминал', 'Детектив', 'Триллер', 'Драма']).join(', ')}
              </span>
            </div>

            {/* Specs Grid Container (Glassmorphism 3x2 Style from 2.0.4) */}
            <div className="mt-5 bg-[#0f0f15]/85 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/[0.08] shadow-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-3.5 sm:gap-y-4 gap-x-4 sm:gap-x-6 text-xs sm:text-[13px]">
                
                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">В главных ролях</span>
                  <span className="text-white font-medium line-clamp-2 break-words">
                    {castNames || 'Майкл С. Холл, Дженнифер Карпентер, Дэвид Зайас'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">Озвучка и дубляж</span>
                  <span className="text-[#ff4b72] font-semibold break-words">
                    LostFilm (голос А. Кравеца), NovaFilm, HDRezka, TV3
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">Создатели / Студия</span>
                  <span className="text-white font-medium truncate block">
                    Showtime, James Manos Jr., Clyde Phillips
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">Жанры</span>
                  <span className="text-white font-medium break-words">
                    {(series.genres || ['Криминал', 'Триллер', 'Детектив']).join(', ')}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">Субтитры</span>
                  <span className="text-emerald-400 font-medium break-words">
                    🇷🇺 Русские (полные), 🇬🇧 English [CC]
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-[#8a8d98] block text-[11px] font-medium mb-1">Качество и формат</span>
                  <span className="font-bold text-[#f5a623] break-words">
                    Full HD 1080p Ultra (Чистый релиз без рекламы)
                  </span>
                </div>

              </div>
            </div>

            {/* Synopsis / Description */}
            <div className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8a8d98] mb-1.5">
                О сюжете
              </h3>
              <p className="text-xs sm:text-sm text-[#b5b8c2] leading-relaxed break-words">
                {series.overview || 'Смотрите все серии сериала онлайн в высоком качестве с чистым звуком и субтитрами на нашем сайте.'}
              </p>
            </div>

          </div>

        </div>
      </div>

    </div>
  );
}
