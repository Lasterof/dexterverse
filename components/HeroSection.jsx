'use client';

import React, { useState, useEffect } from 'react';
import { Play, Bookmark, Share2, Check, Film, Star, Flame } from 'lucide-react';
import { getLastWatched, formatTime } from '@/lib/watchHistory';
import { img } from '@/lib/img';
import { toast } from '@/components/Toaster';

function seasonsLabel(n) {
  if (n === 1) return '1 сезон';
  if (n > 1 && n < 5) return `${n} сезона`;
  return `${n} сезонов`;
}

// KinoNova-style full-bleed cinematic hero
export default function HeroSection({ series, franchiseItem, onWatchClick, onTrailerClick, onContinueWatching, titleAs: Title = 'h1' }) {
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [lastWatched, setLastWatched] = useState(null);

  useEffect(() => {
    const read = () => {
      const lw = getLastWatched();
      setLastWatched(lw && lw.seriesSlug === series?.slug ? lw : null);
    };
    read();
    const interval = setInterval(read, 4000);
    return () => clearInterval(interval);
  }, [series?.slug]);

  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem('dexter_bookmarks') || '[]');
      setBookmarked(list.includes(series?.slug));
    } catch {}
  }, [series?.slug]);

  if (!series) return null;

  const toggleBookmark = () => {
    try {
      const list = JSON.parse(localStorage.getItem('dexter_bookmarks') || '[]');
      const next = list.includes(series.slug) ? list.filter((s) => s !== series.slug) : [...list, series.slug];
      localStorage.setItem('dexter_bookmarks', JSON.stringify(next));
      window.dispatchEvent(new Event('dexter-bookmarks'));
      setBookmarked(next.includes(series.slug));
      toast(next.includes(series.slug) ? 'Сериал добавлен в закладки' : 'Сериал убран из закладок');
    } catch {}
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: series.name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast('Ссылка скопирована');
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const genres = (series.genres || []).slice(0, 3);

  return (
    <section className="relative w-full overflow-hidden">
      {/* Backdrop */}
      <div className="absolute inset-0 -z-20">
        {series.backdropPath && (
          <img
            key={series.backdropPath}
            src={img(series.backdropPath, 1920)}
            srcSet={[828, 1280, 1920].map((w) => `${img(series.backdropPath, w)} ${w}w`).join(', ')}
            sizes="100vw"
            alt=""
            className="dx-hero-img w-full h-full object-cover object-[center_20%]"
            fetchPriority="high"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c] via-[#0a0a0c]/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/30 to-[#0a0a0c]/40" />
        <div className="absolute inset-0 dx-hero-vignette" />
        <div className="dx-grain" />
      </div>

      <div className="relative max-w-[1750px] mx-auto px-[var(--page-edge)] pt-[20vh] sm:pt-28 lg:pt-36 pb-6 sm:pb-16 min-h-[440px] sm:min-h-[600px] lg:min-h-[min(760px,82vh)] flex flex-col justify-end">
        <div key={series.slug} className="max-w-2xl dx-stagger">
          {franchiseItem?.badge && (
            <div className="mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold uppercase tracking-wider text-white">
                <Flame className="w-3 h-3 text-[#ff4b72]" />
                {franchiseItem.badge}
              </span>
            </div>
          )}

          <Title className="font-display text-[60px] sm:text-[92px] lg:text-[118px] text-white leading-[0.9]">
            {series.name}
          </Title>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mt-4 text-[13px] sm:text-sm text-[#d1d5db] font-medium">
            <span>{franchiseItem?.period || series.year}</span>
            <span className="px-1.5 py-0.5 rounded border border-white/30 text-[11px] font-bold leading-none">18+</span>
            <span>{seasonsLabel(series.numberOfSeasons || 1)}</span>
            {genres.length > 0 && (
              <>
                <span className="text-white/30">•</span>
                <span className="capitalize">{genres.join(', ')}</span>
              </>
            )}
            {series.rating && (
              <span className="flex items-center gap-1.5 font-bold" title={`Рейтинг IMDb: ${series.rating}/10`}>
                <span className="px-1.5 py-0.5 rounded bg-[#f5c518] text-black text-[10px] font-black leading-none tracking-wider">IMDb</span>
                <span className="flex items-center gap-1 text-[#f5c518]">
                  <Star className="w-3.5 h-3.5 fill-[#f5c518]" />
                  {series.rating}
                </span>
              </span>
            )}
          </div>

          <p className="mt-4 text-sm sm:text-[15px] text-[#c9c9d0] leading-relaxed line-clamp-2 sm:line-clamp-4">
            {series.overview}
          </p>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-5 sm:mt-7">
            {lastWatched ? (
              <button
                onClick={() => onContinueWatching?.(lastWatched.seriesSlug, lastWatched.season, lastWatched.episode)}
                className="dx-cta relative overflow-hidden h-12 flex-1 sm:flex-none justify-center min-w-0 px-3 sm:px-7 rounded-xl font-bold text-[13px] sm:text-sm flex items-center gap-2 sm:gap-2.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>
                  Продолжить · {lastWatched.season}×{String(lastWatched.episode).padStart(2, '0')}
                  {lastWatched.currentTime ? <span className="max-sm:hidden font-medium text-white/70"> · {formatTime(lastWatched.currentTime)}</span> : null}
                </span>
                {lastWatched.percent > 0 && (
                  <span className="absolute left-0 bottom-0 h-[3px] bg-white/80" style={{ width: `${lastWatched.percent}%` }} aria-hidden="true" />
                )}
              </button>
            ) : (
              <button
                onClick={onWatchClick}
                className="dx-cta h-12 flex-1 sm:flex-none justify-center px-7 rounded-xl font-bold text-sm flex items-center gap-2.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Смотреть
              </button>
            )}

            {series.trailerKey && (
              <button
                onClick={onTrailerClick}
                aria-label="Трейлер"
                className="h-12 w-12 sm:w-auto sm:px-5 justify-center rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span className="max-sm:hidden">Трейлер</span>
              </button>
            )}

            <button
              onClick={toggleBookmark}
              className={`h-12 w-12 rounded-xl backdrop-blur-md border grid place-items-center transition-all cursor-pointer ${
                bookmarked ? 'bg-[#c8102e]/20 border-[#c8102e]/60 text-[#ff4b72]' : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
              }`}
              title={bookmarked ? 'В закладках' : 'В закладки'}
              aria-label={bookmarked ? 'Убрать из закладок' : 'Добавить в закладки'}
              aria-pressed={bookmarked}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
            </button>

            <button
              onClick={handleShare}
              className="h-12 w-12 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white grid place-items-center transition-all cursor-pointer"
              title="Поделиться"
              aria-label="Поделиться"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
