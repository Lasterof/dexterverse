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
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import dexterData from '@/data/dexterSeries.json';
import { pathForSeries } from '@/lib/seo';
import { getLastSeriesState, saveSeriesState } from '@/lib/watchHistory';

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

const getSeriesTitle = (slug) => {
  const item = FRANCHISE_INFO.find(f => f.slug === slug);
  return item ? item.title : 'Декстер (Оригинал)';
};

export default function DexterView({ initialSlug = 'dexter' }) {
  const [currentSlug, setCurrentSlug] = useState(initialSlug);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [trailerSignal, setTrailerSignal] = useState(0);

  useEffect(() => {
    setMounted(true);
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
        const title = getSeriesTitle(startSlug);
        document.title = startSlug === 'dexter'
          ? 'Dexter смотреть без рекламы в озвучке TVShows'
          : `${title} — смотреть без рекламы в озвучке TVShows | DexterVerse`;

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
        document.title = slug === 'dexter'
          ? 'Dexter смотреть без рекламы в озвучке TVShows'
          : `${title} — смотреть без рекламы в озвучке TVShows | DexterVerse`;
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

  // Handle selecting a season
  const handleSelectSeason = (seasonNum) => {
    setSelectedSeason(seasonNum);
    setSelectedEpisode(1);
    saveSeriesState(currentSlug, { season: seasonNum, episode: 1 });
    if (typeof window !== 'undefined') {
      try {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('season', seasonNum);
        newUrl.searchParams.set('episode', 1);
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);
      } catch {}
    }
  };

  // Handle selecting an episode
  const handleSelectEpisode = (seasonNum, episodeNum) => {
    setSelectedSeason(seasonNum);
    setSelectedEpisode(episodeNum);
    saveSeriesState(currentSlug, { season: seasonNum, episode: episodeNum });
    if (typeof window !== 'undefined') {
      try {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('season', seasonNum);
        newUrl.searchParams.set('episode', episodeNum);
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);
      } catch {}
    }

    if (typeof window !== 'undefined') {
      try {
        const payload = JSON.stringify({
          type: 'view',
          url: `${pathForSeries(currentSlug)}?s=${seasonNum}&e=${episodeNum}`,
          title: `${currentSeries.name} (Сезон ${seasonNum}, Серия ${episodeNum})`,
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

  const handleTrailerClick = () => {
    setTrailerSignal((n) => n + 1);
    handleWatchClick();
  };

  return (
    <div suppressHydrationWarning className="min-h-screen flex flex-col bg-[#09090d] text-white">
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
        onWatchClick={handleWatchClick}
        onTrailerClick={handleTrailerClick}
        onContinueWatching={(targetSlug, seasonNum, episodeNum) => {
          if (targetSlug && targetSlug !== currentSlug) handleSelectSeries(targetSlug);
          handleSelectEpisode(seasonNum, episodeNum);
        }}
      />

      <main className="flex-1 dexter-container pt-2 sm:pt-4">
        <FranchiseBanner
          seriesList={FRANCHISE_INFO}
          seriesData={dexterData}
          currentSlug={currentSlug}
          onSelectSeries={handleSelectSeries}
        />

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

        <SeasonEpisodeSelector
          seriesSlug={currentSlug}
          seasons={currentSeries.seasons || {}}
          totalSeasons={currentSeries.numberOfSeasons || 1}
          selectedSeason={selectedSeason}
          selectedEpisode={selectedEpisode}
          onSelectEpisode={handleSelectEpisode}
          onSelectSeason={handleSelectSeason}
          backdropFallback={currentSeries.backdropPath}
        />

        <SeriesDetails series={currentSeries} franchiseItem={franchiseItem} />

        <ReviewsSection seriesTitle={currentSeries.name} seriesSlug={currentSlug} />
      </main>

      <Footer onSelectSeries={handleSelectSeries} />

      <HarrysCodeModal isOpen={isCodeOpen} onClose={() => setIsCodeOpen(false)} />
    </div>
  );
}
