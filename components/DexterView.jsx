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
import dynamic from 'next/dynamic';
import ContinueWatchingRow from '@/components/ContinueWatchingRow';
import Reveal from '@/components/Reveal';
import WatchOrder from '@/components/WatchOrder';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import dexterData from '@/data/dexterSeries.json';
import { applyRatingsToDexterData } from '@/lib/ratingsHelper';
import UpNextCard from '@/components/UpNextCard';
import EpisodeHeader, { EpisodeBreadcrumbs } from '@/components/EpisodeHeader';
import { img } from '@/lib/img';
import { pathForSeries, seriesTitle, episodePath, episodeTitle } from '@/lib/seo';
import { getLastSeriesState, saveSeriesState } from '@/lib/watchHistory';
import { nextEpisode, updateReleaseSchedule } from '@/lib/voices';
import { track } from '@/lib/track';

// Opened by a few visitors: its code is fetched on first use
const HarrysCodeModal = dynamic(() => import('@/components/HarrysCodeModal'));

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

export default function DexterView({ initialSlug = 'dexter', initialSeason = null, initialEpisode = null }) {
  // Episode pages (/slug/season-N/episode-M) render that episode on the server.
  const episodeMode = initialSeason != null;
  const [currentSlug, setCurrentSlug] = useState(initialSlug);
  const [selectedSeason, setSelectedSeason] = useState(initialSeason || 1);
  const [selectedEpisode, setSelectedEpisode] = useState(initialEpisode || 1);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [trailerSignal, setTrailerSignal] = useState(0);
  const [seriesData, setSeriesData] = useState(dexterData);

  useEffect(() => {
    let mounted = true;
    const fetchRatings = async () => {
      try {
        const res = await fetch('/api/ratings');
        if (!res.ok) return;
        const data = await res.json();
        if (mounted && data?.success && data?.ratings) {
          setSeriesData((prev) => applyRatingsToDexterData(prev, data.ratings));
        }
      } catch {}
    };

    fetchRatings();
    const interval = setInterval(fetchRatings, 3 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchRatings();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mounted = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    fetch('/api/stream?action=schedule')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data?.schedule) {
          updateReleaseSchedule(data.schedule);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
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

  const currentSeries = seriesData[currentSlug] || seriesData['dexter'] || dexterData['dexter'];

  // Handle switching franchise series
  const handleSelectSeries = (slug) => {
    if (!seriesData[slug] && !dexterData[slug]) return;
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
        track({
          type: 'view',
          url: pathForSeries(slug),
          title: title
        });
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
    const seriesName = (seriesData[slug] || currentSeries).name;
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
        track({
          type: 'view',
          url: `${pathForSeries(slug)}?s=${seasonNum}&e=${episodeNum}`,
          title: `${seriesName} (Сезон ${seasonNum}, Серия ${episodeNum})`,
          season: seasonNum,
          episode: episodeNum
        });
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
    ? (currentSeries.seasons?.[upNextRef.season] || []).find((e) => e.episode_number === upNextRef.episode) || null
    : null;

  const handleTrailerClick = () => {
    setTrailerSignal((n) => n + 1);
    handleWatchClick();
  };

  const discoveryRows = (
    <>
          <ContinueWatchingRow
            allSeries={seriesData}
            currentSlug={currentSlug}
            onOpen={(slug, seasonNum, episodeNum) => {
              if (slug !== currentSlug) handleSelectSeries(slug);
              handleSelectEpisode(seasonNum, episodeNum, slug);
            }}
          />
          <FranchiseBanner
            seriesList={FRANCHISE_INFO}
            seriesData={seriesData}
            currentSlug={currentSlug}
            onSelectSeries={handleSelectSeries}
          />
    </>
  );

  return (
    <div suppressHydrationWarning className="relative min-h-screen flex flex-col text-white">
      <Header
        currentSlug={currentSlug}
        onSelectSeries={handleSelectSeries}
        onOpenCode={() => setIsCodeOpen(true)}
        seriesList={FRANCHISE_INFO}
      />

      {episodeMode ? (
        // An episode page is for watching: the player comes first, the series backdrop only tints the top
        <div className="absolute inset-x-0 top-0 h-[520px] -z-20 overflow-hidden pointer-events-none" aria-hidden="true">
          {currentSeries.backdropPath && (
            <img src={img(currentSeries.backdropPath, 480)} alt="" decoding="async" fetchPriority="low" className="w-full h-full object-cover object-[center_20%] opacity-25 blur-sm" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/80 to-ink" />
        </div>
      ) : (
        <HeroSection
          series={currentSeries}
          franchiseItem={franchiseItem}
          onWatchClick={handleWatchClick}
          onTrailerClick={handleTrailerClick}
          onContinueWatching={(targetSlug, seasonNum, episodeNum) => {
            if (targetSlug && targetSlug !== currentSlug) handleSelectSeries(targetSlug);
            handleSelectEpisode(seasonNum, episodeNum, targetSlug);
          }}
        />
      )}

      <main id="main" tabIndex={-1} className="flex-1 flex flex-col dexter-container pt-2 sm:pt-4 outline-none">
        {episodeMode && (
          <EpisodeBreadcrumbs
            series={currentSeries}
            seriesSlug={currentSlug}
            season={selectedSeason}
            episode={selectedEpisode}
            onSelectSeries={handleSelectSeries}
            onSelectSeason={handleSelectSeason}
          />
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
          poster={currentEpisode?.still_path || currentSeries.backdropPath || currentSeries.posterPath}
        />

        {episodeMode && (
          <EpisodeHeader series={currentSeries} seriesSlug={currentSlug} season={selectedSeason} episode={selectedEpisode} data={currentEpisode} />
        )}

        {upNext && <UpNextCard seriesSlug={currentSlug} episode={upNext} fallback={currentSeries.backdropPath} onOpen={handleSelectEpisode} tight={!episodeMode} />}

        {/* Series page: the rows sit above the player on desktop, below it on phones. Episode page: after the episode list. */}
        {!episodeMode && <div className="w-full lg:-order-1">{discoveryRows}</div>}

        {/* key: a search or a filter from one series makes no sense in the next */}
        <SeasonEpisodeSelector
          key={currentSlug}
          seriesSlug={currentSlug}
          seasons={currentSeries.seasons || {}}
          totalSeasons={currentSeries.numberOfSeasons || 1}
          selectedSeason={selectedSeason}
          selectedEpisode={selectedEpisode}
          onSelectEpisode={handleSelectEpisode}
          onSelectSeason={handleSelectSeason}
          backdropFallback={currentSeries.backdropPath}
          allSeries={seriesData}
        />

        {episodeMode && <div className="w-full">{discoveryRows}</div>}

        <Reveal className="w-full">
          <SeriesDetails series={currentSeries} franchiseItem={franchiseItem} />
        </Reveal>

        <Reveal className="w-full">
          <WatchOrder seriesList={FRANCHISE_INFO} seriesData={seriesData} currentSlug={currentSlug} onSelectSeries={handleSelectSeries} />
        </Reveal>

        <Reveal className="w-full">
          <ReviewsSection seriesTitle={currentSeries.name} seriesSlug={currentSlug} />
        </Reveal>
      </main>

      <Footer onSelectSeries={handleSelectSeries} />

      {isCodeOpen && <HarrysCodeModal isOpen onClose={() => setIsCodeOpen(false)} />}
    </div>
  );
}
