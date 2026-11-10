'use client';

import React, { useState, useEffect } from 'react';
import Header from '@/components/Header';
import FranchiseBanner from '@/components/FranchiseBanner';
import HeroSection from '@/components/HeroSection';
import SeasonEpisodeSelector from '@/components/SeasonEpisodeSelector';
import PlayerSection from '@/components/PlayerSection';
import SeriesDetails from '@/components/SeriesDetails';
import ReviewsSection from '@/components/ReviewsSection';
import Footer from '@/components/Footer';
import HarrysCodeModal from '@/components/HarrysCodeModal';
import ContinueWatchingRow from '@/components/ContinueWatchingRow';
import Reveal from '@/components/Reveal';
import Toaster from '@/components/Toaster';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import dexterData from '@/data/dexterSeries.json';
import { pathForSeries, seriesTitle, episodePath, episodeTitle } from '@/lib/seo';
import { getLastSeriesState, saveSeriesState } from '@/lib/watchHistory';
import { nextEpisode } from '@/lib/voices';
import { img } from '@/lib/img';
import { isPlainClick } from '@/lib/seo';
import { Play } from 'lucide-react';

const REVERSE_URL_MAP = {
  'dexter': 'dexter',
  'original': 'dexter',
  'dexter-original': 'dexter',
  'new-blood': 'new-blood',
  'newblood': 'new-blood',
  'original-sin': 'original-sin',
  'originalsin': 'original-sin',
  'resurrection': 'resurrection'
};

// Parsed by hand: new Date('YYYY-MM-DD') shifts the day across time zones and breaks hydration.
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const formatAirDate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
};

const getSeriesTitle = (slug) => {
  const item = FRANCHISE_INFO.find(f => f.slug === slug);
  return item ? item.title : 'Декстер (Оригинал)';
};

export default function DexterView({ initialSlug = 'dexter', initialSeason = null, initialEpisode = null }) {
  // Episode pages (/slug/season-N/episode-M) render that episode on the server.
  const episodeMode = initialSeason != null;
  const [currentSlug, setCurrentSlug] = useState(initialSlug);
  const [selectedSeason, setSelectedSeason] = useState(initialSeason || 1);
  const [selectedEpisode, setSelectedEpisode] = useState(initialEpisode || 1);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [trailerSignal, setTrailerSignal] = useState(0);

  useEffect(() => {
    setMounted(true);
    if (episodeMode) {
      saveSeriesState(initialSlug, { season: initialSeason, episode: initialEpisode });
      return;
    }
    // Safe read of initial search params without next/navigation hook
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const sParam = params.get('series') || params.get('serial');
        let seasonNum = parseInt(params.get('s') || params.get('season') || '', 10);
        let episodeNum = parseInt(params.get('e') || params.get('episode') || '', 10);
        
        // The page itself already knows its series (clean path). Legacy
        // "/?series=…" links on the home page are still understood.
        let startSlug = initialSlug;
        if (initialSlug === 'dexter') {
          if (sParam && REVERSE_URL_MAP[sParam]) startSlug = REVERSE_URL_MAP[sParam];
          else if (sParam && dexterData[sParam]) startSlug = sParam;
          if (startSlug !== initialSlug) setCurrentSlug(startSlug);
        }

        // Restore last watched state if season/episode are not in URL
        const saved = getLastSeriesState(startSlug);
        if (isNaN(seasonNum) || seasonNum < 1) {
          if (saved?.season) seasonNum = Number(saved.season);
        }
        if (isNaN(episodeNum) || episodeNum < 1) {
          if (saved?.episode) episodeNum = Number(saved.episode);
        }

        const finalSeason = !isNaN(seasonNum) && seasonNum > 0 ? seasonNum : 1;
        const finalEpisode = !isNaN(episodeNum) && episodeNum > 0 ? episodeNum : 1;

        setSelectedSeason(finalSeason);
        setSelectedEpisode(finalEpisode);

        // Save active state
        saveSeriesState(startSlug, { season: finalSeason, episode: finalEpisode });

        // Normalise the address bar to the series' clean URL (keeps ?season=&episode=)
        document.title = seriesTitle(startSlug);

        const newUrl = new URL(window.location.href);
        newUrl.pathname = pathForSeries(startSlug);
        newUrl.searchParams.delete('series');
        newUrl.searchParams.delete('serial');
        newUrl.searchParams.delete('s');
        newUrl.searchParams.delete('e');
        newUrl.searchParams.set('season', finalSeason);
        newUrl.searchParams.set('episode', finalEpisode);
        if (saved?.voice && !newUrl.searchParams.has('voice')) {
          newUrl.searchParams.set('voice', saved.voice);
        }
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);
      }
    } catch {}
  }, []);

  const currentSeries = dexterData[currentSlug] || dexterData['dexter'];

  // Handle switching franchise series
  const handleSelectSeries = (slug) => {
    if (!dexterData[slug]) return;
    setCurrentSlug(slug);

    const saved = getLastSeriesState(slug);
    const targetSeason = saved?.season ? Number(saved.season) : 1;
    const targetEpisode = saved?.episode ? Number(saved.episode) : 1;
    setSelectedSeason(targetSeason);
    setSelectedEpisode(targetEpisode);
    saveSeriesState(slug, { season: targetSeason, episode: targetEpisode });

    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });

    if (typeof window !== 'undefined') {
      try {
        const title = getSeriesTitle(slug);
        document.title = seriesTitle(slug);
        const newUrl = new URL(window.location.href);
        newUrl.pathname = pathForSeries(slug);
        newUrl.searchParams.delete('series');
        newUrl.searchParams.delete('serial');
        newUrl.searchParams.delete('s');
        newUrl.searchParams.delete('e');
        newUrl.searchParams.set('season', targetSeason);
        newUrl.searchParams.set('episode', targetEpisode);
        if (saved?.voice) newUrl.searchParams.set('voice', saved.voice);
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);

        // Immediate real-time tracking for series switch
        const payload = JSON.stringify({
          type: 'view',
          url: pathForSeries(slug),
          title: title
        });
        if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
          navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
        } else {
          fetch('/api/analytics/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
          }).catch(() => {});
        }
      } catch {}
    }
  };

  // Shareable, indexable episode URL; keeps other query params (e.g. voice)
  const goToEpisodeUrl = (slug, seasonNum, episodeNum) => {
    const newUrl = new URL(window.location.href);
    ['series', 'serial', 's', 'e', 'season', 'episode'].forEach((k) => newUrl.searchParams.delete(k));
    window.history.replaceState(null, '', episodePath(slug, seasonNum, episodeNum) + newUrl.search);
    document.title = episodeTitle(slug, seasonNum, episodeNum);
  };

  // Handle selecting a season
  const handleSelectSeason = (seasonNum) => {
    setSelectedSeason(seasonNum);
    setSelectedEpisode(1);
    saveSeriesState(currentSlug, { season: seasonNum, episode: 1 });
    if (typeof window !== 'undefined') {
      try {
        goToEpisodeUrl(currentSlug, seasonNum, 1);
      } catch {}
    }
  };

  // Handle selecting an episode
  const handleSelectEpisode = (seasonNum, episodeNum, slugOverride) => {
    // When the series was switched in the same tick, currentSlug in this closure is still the old one.
    const slug = slugOverride || currentSlug;
    const seriesName = (dexterData[slug] || currentSeries).name;
    setSelectedSeason(seasonNum);
    setSelectedEpisode(episodeNum);
    saveSeriesState(slug, { season: seasonNum, episode: episodeNum });
    if (typeof window !== 'undefined') {
      try {
        goToEpisodeUrl(slug, seasonNum, episodeNum);
      } catch {}
    }

    if (typeof window !== 'undefined') {
      try {
        const payload = JSON.stringify({
          type: 'view',
          url: `${pathForSeries(slug)}?s=${seasonNum}&e=${episodeNum}`,
          title: `${seriesName} (Сезон ${seasonNum}, Серия ${episodeNum})`,
          season: seasonNum,
          episode: episodeNum
        });
        if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
          navigator.sendBeacon('/api/analytics/track', new Blob([payload], { type: 'application/json' }));
        } else {
          fetch('/api/analytics/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
          }).catch(() => {});
        }
      } catch {}
    }

    // Smooth scroll to player
    if (typeof window !== 'undefined') {
      const el = document.getElementById('player');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleWatchClick = () => {
    if (typeof window !== 'undefined') {
      const el = document.getElementById('player');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const totalEpisodesInCurrentSeason = (currentSeries.seasons?.[selectedSeason] || []).length || 12;
  const currentEpisode = (currentSeries.seasons?.[selectedSeason] || []).find((e) => e.episode_number === selectedEpisode);
  const franchiseItem = FRANCHISE_INFO.find((f) => f.slug === currentSlug);
  const upNextRef = nextEpisode(currentSlug, currentSeries.seasons || {}, selectedSeason, selectedEpisode);
  const upNext = upNextRef
    ? (currentSeries.seasons?.[upNextRef.season] || []).find((e) => e.episode_number === upNextRef.episode)
    : null;

  const handleTrailerClick = () => {
    setTrailerSignal((n) => n + 1);
    handleWatchClick();
  };

  return (
    <div suppressHydrationWarning className="min-h-screen flex flex-col text-white">
      <Header
        currentSlug={currentSlug}
        onSelectSeries={handleSelectSeries}
        onOpenCode={() => setIsCodeOpen(true)}
        seriesList={FRANCHISE_INFO}
      />

      {/* Full-bleed cinematic hero (KinoNova style) */}
      <HeroSection
        series={currentSeries}
        franchiseItem={franchiseItem}
        titleAs={episodeMode ? 'p' : 'h1'}
        onWatchClick={handleWatchClick}
        onTrailerClick={handleTrailerClick}
        onContinueWatching={(targetSlug, seasonNum, episodeNum) => {
          if (targetSlug && targetSlug !== currentSlug) handleSelectSeries(targetSlug);
          handleSelectEpisode(seasonNum, episodeNum, targetSlug);
        }}
      />

      <main className="flex-1 flex flex-col dexter-container pt-2 sm:pt-4">
        {episodeMode && (
          <section className="w-full mb-8">
            <h1 className="font-display text-[34px] sm:text-[44px] leading-[1.05] text-white">
              {currentSeries.name} — {selectedSeason} сезон, {selectedEpisode} серия
              {currentEpisode?.name ? <span className="text-[#ff4b72]"> «{currentEpisode.name}»</span> : null}
            </h1>
            {currentEpisode?.overview && (
              <p className="mt-3 max-w-3xl text-sm sm:text-[15px] text-[#c4c6cf] leading-relaxed">{currentEpisode.overview}</p>
            )}
            {currentEpisode?.air_date && (
              <p className="mt-2 text-xs text-[#a3a3ad]">
                Премьера: {formatAirDate(currentEpisode.air_date)}
                {currentEpisode.runtime ? ` · ${currentEpisode.runtime} мин` : ''}
              </p>
            )}
          </section>
        )}

        <PlayerSection
          title={currentSeries.name}
          seriesSlug={currentSlug}
          imdbId={currentSeries.imdbId}
          tmdbId={currentSeries.tmdbId}
          selectedSeason={selectedSeason}
          selectedEpisode={selectedEpisode}
          episodeName={currentEpisode?.name || ''}
          totalSeasons={currentSeries.numberOfSeasons || 1}
          totalEpisodesInSeason={totalEpisodesInCurrentSeason}
          onEpisodeChange={handleSelectEpisode}
          onSeasonChange={handleSelectSeason}
          seasons={currentSeries.seasons || {}}
          trailerKey={currentSeries.trailerKey}
          trailerSignal={trailerSignal}
          poster={currentSeries.backdropPath || currentSeries.posterPath}
        />

        {upNextRef && upNext && (
          <a
            href={episodePath(currentSlug, upNextRef.season, upNextRef.episode)}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              handleSelectEpisode(upNextRef.season, upNextRef.episode);
            }}
            className="group w-full sm:-mt-6 mb-12 flex items-center gap-3 sm:gap-5 p-2.5 sm:p-3 rounded-2xl bg-[#151518] border border-white/[0.07] hover:border-[#c8102e]/60 transition-colors"
          >
            <div className="relative w-28 sm:w-44 aspect-video shrink-0 rounded-xl overflow-hidden bg-[#1f1f24]">
              {(upNext.still_path || currentSeries.backdropPath) && (
                <img
                  key={upNext.still_path}
                  src={img(upNext.still_path || currentSeries.backdropPath, 400)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#ff4b72]">
                Следующая серия · {upNextRef.season}×{String(upNextRef.episode).padStart(2, '0')}
              </div>
              <div className="text-sm sm:text-base font-semibold text-white line-clamp-1 mt-0.5">{upNext.name}</div>
              {upNext.overview && <p className="max-sm:hidden text-[12px] text-[#a3a3ad] line-clamp-1 mt-0.5">{upNext.overview}</p>}
            </div>
            <span className="dx-cta shrink-0 w-11 h-11 sm:w-auto sm:h-11 sm:px-5 rounded-full sm:rounded-xl grid sm:flex place-items-center items-center gap-2 text-sm font-bold">
              <Play className="w-4 h-4 fill-white" />
              <span className="max-sm:hidden">Смотреть</span>
            </span>
          </a>
        )}

        {/* Phones get the player first; from lg the series cards go back on top */}
        <div className="w-full lg:-order-1">
          <ContinueWatchingRow
            allSeries={dexterData}
            currentSlug={currentSlug}
            onOpen={(slug, seasonNum, episodeNum) => {
              if (slug !== currentSlug) handleSelectSeries(slug);
              handleSelectEpisode(seasonNum, episodeNum, slug);
            }}
          />
          <FranchiseBanner
            seriesList={FRANCHISE_INFO}
            seriesData={dexterData}
            currentSlug={currentSlug}
            onSelectSeries={handleSelectSeries}
          />
        </div>

        <SeasonEpisodeSelector
          seriesSlug={currentSlug}
          seasons={currentSeries.seasons || {}}
          totalSeasons={currentSeries.numberOfSeasons || 1}
          selectedSeason={selectedSeason}
          selectedEpisode={selectedEpisode}
          onSelectEpisode={handleSelectEpisode}
          onSelectSeason={handleSelectSeason}
          backdropFallback={currentSeries.backdropPath}
          allSeries={dexterData}
        />

        <Reveal className="w-full">
          <SeriesDetails series={currentSeries} franchiseItem={franchiseItem} />
        </Reveal>

        <Reveal className="w-full">
          <ReviewsSection seriesTitle={currentSeries.name} seriesSlug={currentSlug} />
        </Reveal>
      </main>

      <Footer onSelectSeries={handleSelectSeries} />

      <HarrysCodeModal isOpen={isCodeOpen} onClose={() => setIsCodeOpen(false)} />
      <Toaster />
    </div>
  );
}
