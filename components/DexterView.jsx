'use client';

import React, { useState, useEffect } from 'react';
import Header from '@/components/Header';
import FranchiseBanner from '@/components/FranchiseBanner';
import HeroSection from '@/components/HeroSection';
import SeasonEpisodeSelector from '@/components/SeasonEpisodeSelector';
import PlayerSection from '@/components/PlayerSection';
import CastCarousel from '@/components/CastCarousel';
import ReviewsSection from '@/components/ReviewsSection';
import Footer from '@/components/Footer';
import HarrysCodeModal from '@/components/HarrysCodeModal';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import dexterData from '@/data/dexterSeries.json';

const SERIES_URL_MAP = {
  'dexter': 'dexter-original',
  'new-blood': 'new-blood',
  'original-sin': 'original-sin',
  'resurrection': 'resurrection'
};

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

export default function DexterView() {
  const [currentSlug, setCurrentSlug] = useState('dexter');
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Safe read of initial search params without next/navigation hook
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const sParam = params.get('series') || params.get('serial');
        const seasonNum = parseInt(params.get('s') || '', 10);
        const episodeNum = parseInt(params.get('e') || '', 10);
        
        let initialSlug = 'dexter';
        if (sParam && REVERSE_URL_MAP[sParam]) {
          initialSlug = REVERSE_URL_MAP[sParam];
          setCurrentSlug(initialSlug);
        } else if (sParam && dexterData[sParam]) {
          initialSlug = sParam;
          setCurrentSlug(initialSlug);
        }

        if (!isNaN(seasonNum) && seasonNum > 0) setSelectedSeason(seasonNum);
        if (!isNaN(episodeNum) && episodeNum > 0) setSelectedEpisode(episodeNum);

        // Update browser tab title and address bar URL
        const title = getSeriesTitle(initialSlug);
        document.title = `Открыто: ${title} — Смотреть онлайн | DEXTER FAN`;
        const urlParam = SERIES_URL_MAP[initialSlug] || initialSlug;
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('series', urlParam);
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);
      }
    } catch {}
  }, []);

  const currentSeries = dexterData[currentSlug] || dexterData['dexter'];

  // Handle switching franchise series
  const handleSelectSeries = (slug) => {
    if (!dexterData[slug]) return;
    setCurrentSlug(slug);
    setSelectedSeason(1);
    setSelectedEpisode(1);

    if (typeof window !== 'undefined') {
      try {
        const title = getSeriesTitle(slug);
        document.title = `Открыто: ${title} — Смотреть онлайн | DEXTER FAN`;
        const urlParam = SERIES_URL_MAP[slug] || slug;
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('series', urlParam);
        newUrl.searchParams.delete('s');
        newUrl.searchParams.delete('e');
        window.history.replaceState(null, '', newUrl.pathname + newUrl.search);

        // Immediate real-time tracking for series switch
        const payload = JSON.stringify({
          type: 'view',
          url: `/?series=${urlParam}`,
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
  };

  // Handle selecting an episode
  const handleSelectEpisode = (seasonNum, episodeNum) => {
    setSelectedSeason(seasonNum);
    setSelectedEpisode(episodeNum);

    if (typeof window !== 'undefined') {
      try {
        const payload = JSON.stringify({
          type: 'view',
          url: `/?series=${currentSlug}&s=${seasonNum}&e=${episodeNum}`,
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

  return (
    <div suppressHydrationWarning className="min-h-screen flex flex-col bg-[#07070a] text-white">
      
      {/* Top Header */}
      <Header
        currentSlug={currentSlug}
        onSelectSeries={handleSelectSeries}
        onOpenCode={() => setIsCodeOpen(true)}
        seriesList={FRANCHISE_INFO}
      />

      {/* Main Container */}
      <main className="flex-1 dexter-container pt-4 sm:pt-6">
        
        {/* Franchise 4-Show Selector Banner */}
        <FranchiseBanner
          seriesList={FRANCHISE_INFO}
          currentSlug={currentSlug}
          onSelectSeries={handleSelectSeries}
        />

        {/* Hero Section: Poster, Specs Card, Synopsis */}
        <HeroSection
          series={currentSeries}
          onWatchClick={handleWatchClick}
          onContinueWatching={(targetSlug, seasonNum, episodeNum) => {
            if (targetSlug && targetSlug !== currentSlug) {
              handleSelectSeries(targetSlug);
            }
            handleSelectEpisode(seasonNum, episodeNum);
          }}
        />

        {/* Interactive Video Player Section (Clean / Ad-free) */}
        <PlayerSection
          title={currentSeries.name}
          seriesSlug={currentSlug}
          imdbId={currentSeries.imdbId}
          tmdbId={currentSeries.tmdbId}
          selectedSeason={selectedSeason}
          selectedEpisode={selectedEpisode}
          totalSeasons={currentSeries.numberOfSeasons || 1}
          totalEpisodesInSeason={totalEpisodesInCurrentSeason}
          onEpisodeChange={handleSelectEpisode}
          trailerKey={currentSeries.trailerKey}
          poster={currentSeries.backdropPath || currentSeries.posterPath}
        />

        {/* Seasons & Episodes Selector */}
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

        {/* Cast & Characters Carousel */}
        <CastCarousel
          cast={currentSeries.cast || []}
          title={`Актёрский состав сериала «${currentSeries.name}»`}
        />

        {/* Authentic Reviews & Comments Section */}
        <ReviewsSection
          seriesTitle={currentSeries.name}
          seriesSlug={currentSlug}
        />

      </main>

      {/* Footer */}
      <Footer onSelectSeries={handleSelectSeries} />

      {/* Harry's Code Modal */}
      <HarrysCodeModal
        isOpen={isCodeOpen}
        onClose={() => setIsCodeOpen(false)}
      />
    </div>
  );
}
