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
import SoundtracksModal from '@/components/SoundtracksModal';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import dexterData from '@/data/dexterSeries.json';

export default function DexterView() {
  const [currentSlug, setCurrentSlug] = useState('dexter');
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [isSoundtracksOpen, setIsSoundtracksOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Safe read of initial search params without next/navigation hook
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const sParam = params.get('series');
        const seasonNum = parseInt(params.get('s') || '', 10);
        const episodeNum = parseInt(params.get('e') || '', 10);
        if (sParam && dexterData[sParam]) setCurrentSlug(sParam);
        if (!isNaN(seasonNum) && seasonNum > 0) setSelectedSeason(seasonNum);
        if (!isNaN(episodeNum) && episodeNum > 0) setSelectedEpisode(episodeNum);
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
        onOpenSoundtracks={() => setIsSoundtracksOpen(true)}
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

      {/* Soundtracks Modal */}
      <SoundtracksModal
        isOpen={isSoundtracksOpen}
        onClose={() => setIsSoundtracksOpen(false)}
      />

    </div>
  );
}
