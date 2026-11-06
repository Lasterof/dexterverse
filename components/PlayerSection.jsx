'use client';

import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  RotateCw, 
  ShieldCheck, 
  Tv, 
  ChevronLeft, 
  ChevronRight, 
  Maximize2,
  Mic,
  Volume2
} from 'lucide-react';
import { getPlayerServers } from '@/lib/player';
import DexterNativePlayer from '@/components/DexterNativePlayer';

const DEXTER_VOICES = [
  { id: 'tvshows', name: 'TVShows', badge: '1080p', desc: 'Студийный дубляж TVShows' },
  { id: 'lostfilm', name: 'LostFilm', badge: '1080p', desc: 'Студия LostFilm' },
  { id: 'original', name: 'Оригинал с субтитрами', badge: 'ENG / CC', desc: 'Оригинальная английская дорожка и субтитры' },
  { id: 'novafilm', name: 'NovaFilm', badge: 'Классика', desc: 'Классический перевод NovaFilm (голос С. Бурунова)' },
  { id: 'multi', name: 'Многоголосый закадровый', badge: 'Проф.', desc: 'Профессиональный многоголосый перевод' },
  { id: 'fox', name: 'Fox', badge: 'ТВ-эфир', desc: 'Официальный перевод телеканала Fox Crime' }
];

export default function PlayerSection({
  title = 'Декстер',
  seriesSlug = 'dexter',
  imdbId = 'tt0773262',
  tmdbId = '1405',
  selectedSeason = 1,
  selectedEpisode = 1,
  totalSeasons = 8,
  totalEpisodesInSeason = 12,
  onEpisodeChange,
  trailerKey = null,
  poster = ''
}) {
  const isMainDexter = seriesSlug === 'dexter';
  const [selectedVoice, setSelectedVoice] = useState('tvshows');
  const [activeServer, setActiveServer] = useState('dexter_clean');
  const [showTrailer, setShowTrailer] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [theatreMode, setTheatreMode] = useState(false);
  const iframeRef = useRef(null);

  const servers = getPlayerServers({
    imdbId,
    tmdbId,
    season: selectedSeason,
    episode: selectedEpisode
  });

  const currentServerObj = servers.find((s) => s.id === activeServer) || servers[0];
  const currentVoiceObj = DEXTER_VOICES.find((v) => v.id === selectedVoice) || DEXTER_VOICES[0];

  const trailerUrl = trailerKey 
    ? `https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`
    : null;

  // Track video play launch for admin analytics
  useEffect(() => {
    try {
      const payload = JSON.stringify({
        type: 'play',
        url: typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : '/',
        title: `${title} (Сезон ${selectedSeason}, Серия ${selectedEpisode})`,
        mediaId: seriesSlug,
        mediaType: 'tv',
        server: activeServer,
        season: selectedSeason,
        episode: selectedEpisode
      });

      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/analytics/track', blob);
      } else {
        fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true
        }).catch(() => {});
      }
    } catch {}
  }, [seriesSlug, selectedSeason, selectedEpisode, activeServer, title]);

  const handlePrevEpisode = () => {
    if (selectedEpisode > 1) {
      onEpisodeChange(selectedSeason, selectedEpisode - 1);
    }
  };

  const handleNextEpisode = () => {
    if (selectedEpisode < totalEpisodesInSeason) {
      onEpisodeChange(selectedSeason, selectedEpisode + 1);
    }
  };

  return (
    <div 
      id="player" 
      className={`scroll-mt-24 w-full mb-12 transition-all ${
        theatreMode ? 'fixed inset-0 z-50 bg-black/95 p-4 sm:p-8 overflow-y-auto' : 'relative'
      }`}
    >
      <div className={`${theatreMode ? 'max-w-6xl mx-auto' : 'w-full'}`}>
        
        {/* Player Top Bar: Episode status and episode controls */}
        <div className="bg-[#0f0f15] rounded-t-3xl p-4 sm:p-5 border border-white/[0.08] border-b-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* Left: Active Episode Status */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#e50938] to-[#990022] flex items-center justify-center text-white shadow-lg shadow-[#e50938]/30 shrink-0">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-[900] text-white">
                  {title} — {selectedSeason} сезон, {selectedEpisode} серия
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                  Без рекламы
                </span>
                {isMainDexter && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[#e50938]/20 text-[#ff4d6d] border border-[#e50938]/30 shrink-0 flex items-center gap-1">
                    <Volume2 className="w-3 h-3 inline" />
                    {currentVoiceObj.name}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#8a8d98]">
                {isMainDexter 
                  ? `Собственный плеер Dexter PRO • Озвучка: ${currentVoiceObj.desc}`
                  : currentServerObj.desc
                }
              </p>
            </div>
          </div>

          {/* Right: Quick episode jumpers & tools */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            {/* Prev Episode */}
            <button
              onClick={handlePrevEpisode}
              disabled={selectedEpisode <= 1}
              className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all ${
                selectedEpisode <= 1
                  ? 'opacity-40 cursor-not-allowed bg-white/[0.02] border-white/5 text-[#8a8d98]'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white cursor-pointer active:scale-95'
              }`}
              title="Предыдущая серия"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Пред.</span>
            </button>

            {/* Next Episode */}
            <button
              onClick={handleNextEpisode}
              disabled={selectedEpisode >= totalEpisodesInSeason}
              className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all ${
                selectedEpisode >= totalEpisodesInSeason
                  ? 'opacity-40 cursor-not-allowed bg-white/[0.02] border-white/5 text-[#8a8d98]'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-white cursor-pointer active:scale-95'
              }`}
              title="Следующая серия"
            >
              <span className="hidden sm:inline">След.</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Refresh Player */}
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[#d1d5db] hover:text-white transition-all cursor-pointer"
              title="Обновить плеер"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            {/* Theatre Mode */}
            <button
              onClick={() => setTheatreMode(!theatreMode)}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                theatreMode
                  ? 'bg-[#e50938] text-white border-[#e50938]'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-[#d1d5db] hover:text-white'
              }`}
              title={theatreMode ? 'Выйти из кинотеатра' : 'Режим кинотеатра'}
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* Sub-bar: Server Selector (All titles) */}
        <div className="bg-[#12121c] px-4 py-2.5 border-x border-white/[0.08] flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-bold text-[#8a8d98] shrink-0 uppercase tracking-wider mr-1">
            Плееры:
          </span>

          {servers.map((s) => {
            const isCurrent = activeServer === s.id && !showTrailer;
            return (
              <button
                key={s.id}
                onClick={() => {
                  setShowTrailer(false);
                  setActiveServer(s.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  isCurrent
                    ? 'bg-[#e50938] text-white shadow-md shadow-[#e50938]/30 scale-[1.02]'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] text-[#9aa0a6] hover:text-white border border-white/5'
                }`}
              >
                <span>{s.name}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                  isCurrent ? 'bg-black/30 text-white' : 'bg-white/10 text-[#8a8d98]'
                }`}>
                  {s.badge}
                </span>
              </button>
            );
          })}

          {/* Official Trailer Button if available */}
          {trailerKey && (
            <button
              onClick={() => setShowTrailer(!showTrailer)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ml-auto ${
                showTrailer
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] text-rose-400'
              }`}
            >
              <Play className="w-3 h-3 fill-rose-400" />
              <span>{showTrailer ? 'Вернуться к серии' : 'Трейлер'}</span>
            </button>
          )}
        </div>

        {/* Video Player Display (Reliable multi-server player) */}
        <div className="relative aspect-video w-full bg-[#050507] border-x border-white/[0.08] overflow-hidden shadow-2xl">
          {showTrailer && trailerUrl ? (
            <iframe
              src={trailerUrl}
              title={`${title} - Официальный трейлер`}
              className="w-full h-full border-0 absolute inset-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          ) : activeServer === 'dexter_clean' ? (
            <DexterNativePlayer
              key={`native-${selectedSeason}-${selectedEpisode}-${selectedVoice}-${reloadKey}`}
              title={title}
              seriesSlug={seriesSlug}
              imdbId={imdbId}
              season={selectedSeason}
              episode={selectedEpisode}
              voice={selectedVoice}
              poster={poster}
              onVoiceChange={setSelectedVoice}
            />
          ) : (
            <iframe
              key={`${activeServer}-${selectedSeason}-${selectedEpisode}-${reloadKey}`}
              ref={iframeRef}
              src={currentServerObj.url}
              title={`${title} - Сезон ${selectedSeason}, Серия ${selectedEpisode}`}
              className="w-full h-full border-0 absolute inset-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          )}
        </div>

        {/* Player Bottom Info Bar */}
        <div className="bg-[#0f0f15] rounded-b-3xl p-4 sm:p-5 border border-white/[0.08] border-t-0 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8a8d98]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              В плеере доступны звуковые дорожки и субтитры: выбор озвучки в настройках плеера (шестеренка ⚙️ / звук), а субтитры переключаются по значку <b>[CC]</b>.
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[#d1d5db]">
              Сезон <b>{selectedSeason}</b> из {totalSeasons}
            </span>
            <span>•</span>
            <span className="text-[#d1d5db]">
              Серия <b>{selectedEpisode}</b> из {totalEpisodesInSeason}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
