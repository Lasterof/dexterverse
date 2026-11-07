'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, RotateCw, Film, ChevronLeft, ChevronRight, Maximize2, Volume2, Mic, Check, ChevronDown } from 'lucide-react';
import { getPlayerServers } from '@/lib/player';
import DexterNativePlayer from '@/components/DexterNativePlayer';

const DEXTER_VOICES = [
  { id: 'tvshows', name: 'TVShows', badge: '1080p', desc: 'Студийный дубляж TVShows' },
  { id: 'hdrezka', name: 'HDRezka Studio', badge: '1080p', desc: 'Студийный дубляж HDRezka Studio' },
  { id: 'lostfilm', name: 'LostFilm', badge: '1080p', desc: 'Студия LostFilm' },
  { id: 'original', name: 'Оригинал с субтитрами', badge: 'ENG / CC', desc: 'Оригинальная английская дорожка и субтитры' },
  { id: 'novafilm', name: 'NovaFilm', badge: 'Классика', desc: 'Классический перевод NovaFilm (голос С. Бурунова)' },
  { id: 'multi', name: 'Многоголосый закадровый', badge: 'Проф.', desc: 'Профессиональный многоголосый перевод' },
  { id: 'fox', name: 'Fox', badge: 'ТВ-эфир', desc: 'Официальный перевод телеканала Fox Crime' }
];

function sendPlayEvent(payloadObj) {
  try {
    const payload = JSON.stringify(payloadObj);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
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

const SERVER_LABELS = {
  dexter_clean: { short: 'Сервер 1', tag: '1080p' },
  dexter_mirror: { short: 'Сервер 2', tag: 'Зеркало' },
  kodik: { short: 'Сервер 3', tag: 'Озвучки' }
};

export default function PlayerSection({
  title = 'Декстер',
  seriesSlug = 'dexter',
  imdbId = 'tt0773262',
  tmdbId = '1405',
  selectedSeason = 1,
  selectedEpisode = 1,
  episodeName = '',
  totalSeasons = 8,
  totalEpisodesInSeason = 12,
  onEpisodeChange,
  onSeasonChange,
  seasons = {},
  trailerKey = null,
  trailerSignal = 0,
  poster = ''
}) {
  const [selectedVoice, setSelectedVoice] = useState('tvshows');
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const voiceMenuRef = useRef(null);
  const [activeServer, setActiveServer] = useState('dexter_clean');
  const [showTrailer, setShowTrailer] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [theatreMode, setTheatreMode] = useState(false);
  const iframeRef = useRef(null);
  const trackedPlayKey = useRef('');

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (voiceMenuRef.current && !voiceMenuRef.current.contains(e.target)) {
        setVoiceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  // Sync voice from URL if provided (?voice=hdrezka or ?v=hdrezka)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const p = new URLSearchParams(window.location.search);
        const v = (p.get('voice') || p.get('v') || '').toLowerCase().trim();
        if (v && DEXTER_VOICES.some(item => item.id === v)) {
          setSelectedVoice(v);
        }
      } catch {}
    }
  }, []);

  // Hero "Трейлер" button
  useEffect(() => {
    if (trailerSignal > 0 && trailerKey) setShowTrailer(true);
  }, [trailerSignal, trailerKey]);

  // Count a "play" only when playback really starts (once per episode/server),
  // not on every page load as before.
  const reportPlay = useCallback(() => {
    const key = `${seriesSlug}_${selectedSeason}_${selectedEpisode}_${activeServer}`;
    if (trackedPlayKey.current === key) return;
    trackedPlayKey.current = key;
    sendPlayEvent({
      type: 'play',
      url: typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : '/',
      title: `${title} (Сезон ${selectedSeason}, Серия ${selectedEpisode})`,
      mediaId: seriesSlug,
      mediaType: 'tv',
      server: activeServer,
      season: selectedSeason,
      episode: selectedEpisode
    });
  }, [seriesSlug, selectedSeason, selectedEpisode, activeServer, title]);

  // Iframe servers: the clean-player shield posts {event:'play'} to the parent
  useEffect(() => {
    const onMessage = (ev) => {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const d = ev.data;
      const isPlay = d && typeof d === 'object'
        ? (d.event === 'play' || d.type === 'play' || d.key === 'kodik_player_play')
        : (typeof d === 'string' && /play/i.test(d));
      if (isPlay) reportPlay();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [reportPlay]);

  useEffect(() => {
    if (!theatreMode) return;
    const onKey = (e) => { if (e.key === 'Escape') setTheatreMode(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theatreMode]);

  const hasPrev = selectedEpisode > 1;
  const hasNext = selectedEpisode < totalEpisodesInSeason;

  const iconBtn = 'w-9 h-9 rounded-full grid place-items-center border transition-all';
  const iconBtnOn = 'bg-[#1a1a24] hover:bg-[#232331] border-white/[0.08] text-white cursor-pointer';
  const iconBtnOff = 'bg-transparent border-white/[0.04] text-white/25 cursor-not-allowed';

  return (
    <section
      id="player"
      className={`scroll-mt-28 w-full mb-12 ${
        theatreMode ? 'fixed inset-0 z-[60] bg-black/95 p-3 sm:p-8 overflow-y-auto' : 'relative'
      }`}
    >
      <div className={`${theatreMode ? 'max-w-6xl mx-auto' : 'w-full'} kn-surface rounded-3xl relative z-20`}>

        {/* Header: title + season/episode + voice + server tabs */}
        <div className="relative z-40 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-white/[0.04]">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <span className="kn-section-icon"><Play className="w-4 h-4 fill-current" /></span>
            <div className="min-w-0 mr-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">Плеер</h2>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-[#d1d5db]">Full HD</span>
              </div>
            </div>

            {/* Quick Season Switcher */}
            {totalSeasons > 1 && (
              <div className="flex items-center gap-1 bg-[#0c0c11] p-1 rounded-xl border border-white/[0.06] shrink-0">
                {totalSeasons <= 4 ? (
                  Array.from({ length: totalSeasons }, (_, i) => i + 1).map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        if (onSeasonChange) onSeasonChange(s);
                        else if (onEpisodeChange) onEpisodeChange(s, 1);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        selectedSeason === s
                          ? 'bg-[#e50938] text-white shadow-md shadow-[#e50938]/30'
                          : 'text-[#8a8d98] hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {s} сезон
                    </button>
                  ))
                ) : (
                  <select
                    value={selectedSeason}
                    onChange={(e) => {
                      const s = Number(e.target.value);
                      if (onSeasonChange) onSeasonChange(s);
                      else if (onEpisodeChange) onEpisodeChange(s, 1);
                    }}
                    className="bg-transparent text-white text-xs font-bold px-2 py-1 outline-none cursor-pointer"
                  >
                    {Array.from({ length: totalSeasons }, (_, i) => i + 1).map((s) => (
                      <option key={s} value={s} className="bg-[#12121c] text-white">
                        {s} сезон
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Episode Selector Dropdown */}
            <div className="relative shrink-0">
              <select
                value={selectedEpisode}
                onChange={(e) => onEpisodeChange && onEpisodeChange(selectedSeason, Number(e.target.value))}
                className="bg-[#0c0c11] text-[#d1d5db] hover:text-white border border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs font-semibold outline-none cursor-pointer transition-all hover:border-white/20"
              >
                {Array.from({ length: totalEpisodesInSeason }, (_, i) => i + 1).map((ep) => {
                  const epData = (seasons[String(selectedSeason)] || [])[ep - 1];
                  const epTitle = epData?.name ? ` · ${epData.name}` : '';
                  return (
                    <option key={ep} value={ep} className="bg-[#12121c] text-white">
                      {ep} серия{epTitle}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Voice Dropdown (Слева сверху прямо над плеером) */}
            <div className="relative shrink-0" ref={voiceMenuRef}>
              <button
                type="button"
                onClick={() => setVoiceMenuOpen(!voiceMenuOpen)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  voiceMenuOpen 
                    ? 'bg-[#1e1e2d] text-white border-[#e50938]' 
                    : 'bg-[#0c0c11] text-white border-white/[0.08] hover:border-white/20 hover:bg-[#151520]'
                }`}
                title="Сменить озвучку"
              >
                <Mic className="w-3.5 h-3.5 text-[#e50938]" />
                <span>{currentVoiceObj.name}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-[#d1d5db] font-semibold">
                  {currentVoiceObj.badge}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#8a8d98] transition-transform ${voiceMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Popover Dropdown Menu (Всплывает наверх или вправо, больше никогда не обрезается) */}
              {voiceMenuOpen && (
                <div className="absolute left-0 bottom-full mb-2 w-72 sm:w-80 bg-[#12121c]/98 border border-white/15 rounded-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.85)] p-2 z-[100] backdrop-blur-2xl max-h-80 overflow-y-auto no-scrollbar">
                  <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-[#8a8d98] uppercase tracking-wider border-b border-white/[0.06] mb-1.5">
                    <span>Выбор озвучки</span>
                    <span className="text-[10px] text-emerald-400">7 студий</span>
                  </div>
                  <div className="space-y-1">
                    {DEXTER_VOICES.map((v) => {
                      const isSelected = selectedVoice === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVoice(v.id);
                            setVoiceMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#e50938] text-white font-bold shadow-md shadow-[#e50938]/30'
                              : 'text-[#d1d5db] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5 text-white shrink-0" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-white/20 shrink-0 ml-1" />
                            )}
                            <span className="truncate">{v.name}</span>
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ml-2 ${
                            isSelected ? 'bg-black/30 text-white' : 'bg-white/10 text-[#8a8d98]'
                          }`}>
                            {v.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c0c11] border border-white/[0.06] shrink-0">
              {servers.map((s) => {
                const isCurrent = activeServer === s.id && !showTrailer;
                const label = SERVER_LABELS[s.id] || { short: s.name, tag: s.badge };
                return (
                  <button
                    key={s.id}
                    onClick={() => { setShowTrailer(false); setActiveServer(s.id); }}
                    title={s.desc}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isCurrent ? 'bg-[#e50938] text-white shadow-md shadow-[#e50938]/30' : 'text-[#8a8d98] hover:text-white'
                    }`}
                  >
                    {label.short} <span className={isCurrent ? 'text-white/70' : 'text-[#5d606b]'}>• {label.tag}</span>
                  </button>
                );
              })}
            </div>
            {trailerKey && (
              <button
                onClick={() => setShowTrailer((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  showTrailer ? 'bg-white text-black border-white' : 'bg-[#0c0c11] border-white/[0.06] text-[#d1d5db] hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                {showTrailer ? 'К серии' : 'Трейлер'}
              </button>
            )}
          </div>
        </div>

        {/* Video */}
        <div className="relative aspect-video w-full bg-black">
          {showTrailer && trailerUrl ? (
            <iframe
              src={trailerUrl}
              title={`${title} — трейлер`}
              className="w-full h-full border-0 absolute inset-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          ) : activeServer === 'dexter_clean' ? (
            <DexterNativePlayer
              key={`native-${seriesSlug}-${selectedSeason}-${selectedEpisode}-${selectedVoice}-${reloadKey}`}
              title={title}
              seriesSlug={seriesSlug}
              imdbId={imdbId}
              season={selectedSeason}
              episode={selectedEpisode}
              totalSeasons={totalSeasons}
              totalEpisodesInSeason={totalEpisodesInSeason}
              seasons={seasons}
              voice={selectedVoice}
              poster={poster}
              onVoiceChange={setSelectedVoice}
              onEpisodeChange={onEpisodeChange}
              onSeasonChange={onSeasonChange}
              onPlay={reportPlay}
            />
          ) : (
            <iframe
              key={`${activeServer}-${selectedSeason}-${selectedEpisode}-${reloadKey}`}
              ref={iframeRef}
              src={currentServerObj.url}
              title={`${title} — сезон ${selectedSeason}, серия ${selectedEpisode}`}
              className="w-full h-full border-0 absolute inset-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          )}
        </div>

        {/* Footer: episode navigation + tools */}
        <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#8a8d98] min-w-0">
            <Volume2 className="w-3.5 h-3.5 text-[#e50938] shrink-0" />
            <span className="sm:truncate">
              {activeServer === 'dexter_clean'
                ? <>Озвучка: <b className="text-[#d1d5db]">{currentVoiceObj.name}</b> — меняется в настройках плеера ⚙, субтитры — кнопка CC</>
                : currentServerObj.desc}
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              onClick={() => hasPrev && onEpisodeChange(selectedSeason, selectedEpisode - 1)}
              disabled={!hasPrev}
              className={`${iconBtn} ${hasPrev ? iconBtnOn : iconBtnOff}`}
              title="Предыдущая серия"
              aria-label="Предыдущая серия"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-[#d1d5db] font-semibold tabular-nums px-1">
              {selectedEpisode} / {totalEpisodesInSeason}
            </span>
            <button
              onClick={() => hasNext && onEpisodeChange(selectedSeason, selectedEpisode + 1)}
              disabled={!hasNext}
              className={`${iconBtn} ${hasNext ? iconBtnOn : iconBtnOff}`}
              title="Следующая серия"
              aria-label="Следующая серия"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="w-px h-5 bg-white/10 mx-1" />
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className={`${iconBtn} ${iconBtnOn}`}
              title="Перезагрузить плеер"
              aria-label="Перезагрузить плеер"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setTheatreMode((v) => !v)}
              className={`${iconBtn} ${theatreMode ? 'bg-[#e50938] border-[#e50938] text-white cursor-pointer' : iconBtnOn}`}
              title={theatreMode ? 'Выйти из кинотеатра (Esc)' : 'Режим кинотеатра'}
              aria-label="Режим кинотеатра"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
