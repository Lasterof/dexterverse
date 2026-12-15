'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, RotateCw, Film, ChevronLeft, ChevronRight, Maximize2, Volume2, Clock, Keyboard } from 'lucide-react';
import { track } from '@/lib/track';
import { qualityLabel } from '@/lib/playerHelpers';
import { img } from '@/lib/img';
import { getPlayerServers } from '@/lib/player';
import DexterNativePlayer from '@/components/DexterNativePlayer';
import PlayerControls, { DEXTER_VOICES } from '@/components/PlayerControls';
import { getAvailableVoices, isSeasonReleased, getDefaultVoice, getEpisodeStatus, setLiveReleasedThrough } from '@/lib/voices';
import { useEpisodeSchedule } from '@/lib/useSchedule';
import { isServerDown, markServerDown, clearServerDown, pickFallback } from '@/lib/serverHealth';
import { reasonMessage } from '@/lib/hdrezkaHealth';
import { toast } from '@/components/Toaster';
import { getLastSeriesState, saveSeriesState } from '@/lib/watchHistory';

const PLAYER_KEYS = [
  ['Пробел / K', 'пауза и воспроизведение'],
  ['← →', 'назад и вперёд на 5 с'],
  ['J / L', 'назад и вперёд на 10 с'],
  ['↑ ↓', 'громкость'],
  ['M', 'выключить звук'],
  ['F', 'во весь экран'],
  ['C', 'субтитры'],
  ['N', 'следующая серия'],
  ['0–9', 'перейти к 0–90% серии']
];

// Where to go when HDRezka (a third-party source) does not answer: our own player first, then the mirror
const FALLBACK_ORDER = ['dexter_clean', 'dexter_mirror'];

const SERVER_TAGS = {
  dexter_clean: 'Наш плеер',
  dexter_mirror: 'Зеркало',
  hdrezka: 'HDRezka',
  kodik: 'HDRezka'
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
  const [selectedVoice, setSelectedVoice] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const p = new URLSearchParams(window.location.search);
        const v = (p.get('voice') || p.get('v') || '').toLowerCase().trim();
        if (v && DEXTER_VOICES.some(item => item.id === v)) return v;
        const saved = getLastSeriesState(seriesSlug);
        if (saved?.voice && DEXTER_VOICES.some(item => item.id === saved.voice)) return saved.voice;
      } catch {}
    }
    return getDefaultVoice(seriesSlug, selectedSeason);
  });
  useEpisodeSchedule();
  const [uploadedVoices, setUploadedVoices] = useState(null);
  const defaultServer = seriesSlug === 'resurrection' ? 'dexter_clean' : 'hdrezka';
  const [activeServer, setActiveServer] = useState(defaultServer);
  useEffect(() => { setActiveServer(defaultServer); }, [defaultServer]);
  // HDRezka is somebody else's site: ask whether it answers before showing its frame
  const [rezkaState, setRezkaState] = useState('idle'); // idle | checking | ok
  const [serverNotice, setServerNotice] = useState('');
  const [retryRezka, setRetryRezka] = useState(0);
  const [showTrailer, setShowTrailer] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [theatreMode, setTheatreMode] = useState(false);
  const [videoHeight, setVideoHeight] = useState(0); // what the stream really is, reported by the player
  const [showKeys, setShowKeys] = useState(false);
  const keysRef = useRef(null);
  useEffect(() => { setVideoHeight(0); }, [seriesSlug, selectedSeason, selectedEpisode, activeServer, selectedVoice]);
  const iframeRef = useRef(null);
  const trackedPlayKey = useRef('');
  const autoStartRef = useRef(false); // next episode was chosen by the auto-next countdown

  const servers = getPlayerServers({
    seriesSlug,
    imdbId,
    tmdbId,
    season: selectedSeason,
    episode: selectedEpisode
  });

  const serverIds = servers.map((s) => s.id).join(',');
  const currentServerObj = servers.find((s) => s.id === activeServer) || servers[0];
  const currentVoiceObj = DEXTER_VOICES.find((v) => v.id === selectedVoice) || DEXTER_VOICES[0];

  const handleVoiceChange = (newVoice) => {
    if (!newVoice) return;
    setSelectedVoice(newVoice);
    saveSeriesState(seriesSlug, { season: selectedSeason, episode: selectedEpisode, voice: newVoice });
    if (typeof window !== 'undefined') {
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('voice', newVoice);
        window.history.replaceState(null, '', u.pathname + u.search);
      } catch {}
    }
  };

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
        } else {
          const saved = getLastSeriesState(seriesSlug);
          if (saved?.voice && DEXTER_VOICES.some(item => item.id === saved.voice)) {
            setSelectedVoice(saved.voice);
          }
        }
      } catch {}
    }
  }, [seriesSlug]);

  // Hero "Трейлер" button
  useEffect(() => {
    if (trailerSignal > 0 && trailerKey) setShowTrailer(true);
  }, [trailerSignal, trailerKey]);

  // Fetch actually uploaded voices for this series & season
  useEffect(() => {
    let active = true;
    async function loadVoices() {
      try {
        const res = await fetch(`/api/stream?action=voices&series=${encodeURIComponent(seriesSlug)}&season=${selectedSeason}`);
        const data = await res.json();
        if (active && data.success) {
          if (typeof data.releasedThrough === 'number') {
            setLiveReleasedThrough(seriesSlug, selectedSeason, data.releasedThrough);
          }
          if (Array.isArray(data.voices) && data.voices.length > 0) {
            setUploadedVoices(data.voices);
            // If current voice is not among uploaded voices, check saved voice or fallback
            if (!data.voices.includes(selectedVoice)) {
              const saved = getLastSeriesState(seriesSlug);
              if (saved?.voice && data.voices.includes(saved.voice)) {
                setSelectedVoice(saved.voice);
              } else {
                setSelectedVoice(data.voices[0]);
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load uploaded voices:', err);
      }
    }
    loadVoices();
    return () => { active = false; };
  }, [seriesSlug, selectedSeason]);

  // Ensure selectedVoice matches one of the available voices for this series & season
  useEffect(() => {
    const available = getAvailableVoices(seriesSlug, selectedSeason, uploadedVoices);
    if (available.length > 0 && !available.some((v) => v.id === selectedVoice)) {
      const saved = getLastSeriesState(seriesSlug);
      if (saved?.voice && available.some(v => v.id === saved.voice)) {
        setSelectedVoice(saved.voice);
      } else {
        setSelectedVoice(available[0].id);
      }
    }
  }, [seriesSlug, selectedSeason, uploadedVoices, selectedVoice]);

  // A server did not answer: remember it for a few minutes and open the next one that should work
  const failOver = (failedId, reason) => {
    markServerDown(failedId);
    const next = pickFallback(FALLBACK_ORDER, serverIds.split(','), failedId);
    if (!next) {
      setRezkaState('idle');
      setServerNotice(`${reasonMessage(reason)}. Выберите другой сервер над плеером.`);
      return;
    }
    const name = SERVER_TAGS[next] || next;
    setServerNotice(`${reasonMessage(reason)}: включили «${name}».`);
    toast(`${reasonMessage(reason)}. Включили «${name}»`);
    setActiveServer(next);
  };
  // Effects below outlive a render: they call the latest version through this ref
  const failOverRef = useRef(failOver);
  useEffect(() => { failOverRef.current = failOver; });

  // Count a "play" only when playback really starts (once per episode/server),
  // not on every page load as before.
  const reportPlay = useCallback(() => {
    const key = `${seriesSlug}_${selectedSeason}_${selectedEpisode}_${activeServer}`;
    if (trackedPlayKey.current === key) return;
    trackedPlayKey.current = key;
    track({
      type: 'play',
      url: typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : '/',
      title: `${title} (Сезон ${selectedSeason}, Серия ${selectedEpisode})`,
      mediaId: seriesSlug,
      mediaType: 'tv',
      server: activeServer,
      voice: activeServer === 'dexter_clean' ? selectedVoice : null,
      season: selectedSeason,
      episode: selectedEpisode
    });
  }, [seriesSlug, selectedSeason, selectedEpisode, activeServer, selectedVoice, title]);

  // Iframe servers: the clean-player shield posts {event:'play'} to the parent
  useEffect(() => {
    const onMessage = (ev) => {
      if (!iframeRef.current || ev.source !== iframeRef.current.contentWindow) return;
      const d = ev.data;
      if (d && typeof d === 'object' && d.event === 'unavailable' && d.source === 'hdrezka') {
        failOverRef.current('hdrezka', d.reason);
        return;
      }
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

  useEffect(() => {
    if (!showKeys) return;
    const onDown = (e) => { if (keysRef.current && !keysRef.current.contains(e.target)) setShowKeys(false); };
    const onKey = (e) => { if (e.key === 'Escape') setShowKeys(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [showKeys]);

  const currentEpStatus = getEpisodeStatus(seriesSlug, selectedSeason, selectedEpisode);
  const nextEpStatus = getEpisodeStatus(seriesSlug, selectedSeason, selectedEpisode + 1);
  const released = currentEpStatus.isReleased;

  useEffect(() => {
    if (activeServer !== 'hdrezka' || showTrailer || !released) {
      setRezkaState('idle');
      return;
    }
    if (isServerDown('hdrezka')) {
      failOverRef.current('hdrezka', 'unavailable');
      return;
    }
    let alive = true;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    setRezkaState('checking');
    fetch(`/api/player/hdrezka?probe=1&imdb=${encodeURIComponent(imdbId)}`, { signal: ctl.signal, cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!alive) return;
        if (data?.ok) {
          setServerNotice('');
          setRezkaState('ok');
        } else {
          failOverRef.current('hdrezka', data?.reason);
        }
      })
      .catch(() => { if (alive) failOverRef.current('hdrezka', 'timeout'); })
      .finally(() => clearTimeout(timer));
    return () => { alive = false; ctl.abort(); clearTimeout(timer); };
  }, [activeServer, showTrailer, released, imdbId, retryRezka]);

  const hasPrev = selectedEpisode > 1;
  const hasNext = selectedEpisode < totalEpisodesInSeason && nextEpStatus.isReleased;

  // The premiere notice is text, not a 16:9 frame: on phones it takes the height it needs
  const unreleased = !currentEpStatus.isReleased && !showTrailer;
  const nativeActive = activeServer === 'dexter_clean' && !showTrailer && currentEpStatus.isReleased;
  const firstReleased = (seasons[selectedSeason] || []).find((e) => getEpisodeStatus(seriesSlug, selectedSeason, e.episode_number).isReleased);

  const iconBtn = 'w-10 h-10 rounded-full grid place-items-center border transition-all';
  const iconBtnOn = 'bg-surface-2 hover:bg-surface-3 border-white/[0.08] text-white cursor-pointer';
  const iconBtnOff = 'bg-transparent border-white/[0.04] text-white/25 cursor-not-allowed';

  return (
    <section
      id="player"
      className={`scroll-mt-28 w-full mb-12 max-sm:-order-1 ${
        theatreMode ? 'fixed inset-0 z-[60] bg-black/95 p-3 sm:p-8 overflow-y-auto' : 'relative max-sm:-mx-[var(--page-edge)] max-sm:w-auto'
      }`}
    >
      <div className={`${theatreMode ? 'max-w-6xl mx-auto' : 'w-full'} kn-surface rounded-3xl max-sm:rounded-none max-sm:border-x-0 relative z-20 flex flex-col`}>

        {/* Header: what is playing + servers */}
        <div className="p-4 sm:p-5 pb-0 sm:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="kn-section-icon"><Play className="w-4 h-4 fill-current" /></span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">Плеер</h2>
                {nativeActive && videoHeight > 0 && (
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-soft">{qualityLabel(videoHeight)}</span>
                )}
              </div>
              <p className="text-xs text-muted truncate">
                {title} · {selectedSeason} сезон, {selectedEpisode} серия{episodeName ? ` — ${episodeName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-well border border-white/[0.06] shrink-0">
              {servers.map((s, idx) => {
                const isCurrent = activeServer === s.id && !showTrailer;
                const short = `Сервер ${idx + 1}`;
                const tag = SERVER_TAGS[s.id] || s.tag || s.badge;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      setShowTrailer(false);
                      setServerNotice('');
                      if (s.id === 'hdrezka') { clearServerDown('hdrezka'); setRetryRezka((n) => n + 1); }
                      setActiveServer(s.id);
                    }}
                    title={s.desc}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isCurrent ? 'bg-blood text-white shadow-md shadow-blood/30' : 'text-muted hover:text-white'
                    }`}
                  >
                    {short} <span className={isCurrent ? 'text-white/95 font-medium' : 'text-muted'}>• {tag}</span>
                  </button>
                );
              })}
            </div>
            {trailerKey && (
              <button
                onClick={() => setShowTrailer((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  showTrailer ? 'bg-white text-black border-white' : 'bg-well border-white/[0.06] text-soft hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                {showTrailer ? 'К серии' : 'Трейлер'}
              </button>
            )}
          </div>
        </div>

        {/* Season / episode / voice */}
        <div className="relative z-[80] p-4 sm:p-5">
          <PlayerControls
            seriesSlug={seriesSlug}
            totalSeasons={totalSeasons}
            selectedSeason={selectedSeason}
            onSeasonSelect={(s) => (onSeasonChange ? onSeasonChange(s) : onEpisodeChange?.(s, 1))}
            episodes={seasons[String(selectedSeason)] || seasons[selectedSeason] || []}
            totalEpisodes={totalEpisodesInSeason}
            selectedEpisode={selectedEpisode}
            onEpisodeSelect={(ep) => onEpisodeChange?.(selectedSeason, ep)}
            selectedVoice={selectedVoice}
            onVoiceSelect={handleVoiceChange}
            voiceDisabled={activeServer !== 'dexter_clean' || showTrailer}
            uploadedVoices={uploadedVoices}
          />
        </div>

        {/* Video. First in the card on every screen, and never taller than the window: the controls stay in view. */}
        <div className={`relative isolate z-0 -order-1 w-full bg-black overflow-hidden sm:rounded-t-3xl ${unreleased ? 'sm:aspect-video' : 'aspect-video'} ${theatreMode ? 'max-h-[calc(100dvh-13rem)]' : 'lg:max-h-[calc(100dvh-var(--header-h)-11.5rem)] lg:min-h-[360px]'}`}>
          {showTrailer && trailerUrl ? (
            <iframe
              src={trailerUrl}
              title={`${title} — трейлер`}
              className="w-full h-full border-0 absolute inset-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          ) : !currentEpStatus.isReleased ? (
            <div className="sm:absolute sm:inset-0 flex flex-col items-center justify-center px-6 py-8 text-center bg-gradient-to-b from-surface via-ink to-ink-deep">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/25 grid place-items-center mb-4 text-amber-400 shadow-xl shadow-amber-500/10">
                <Clock className="w-8 h-8 stroke-[1.8]" />
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-bold uppercase tracking-wider mb-2.5">
                {currentEpStatus.isNext ? 'Следующая серия' : 'Серия ещё не вышла'}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                Сезон {selectedSeason}, Серия {selectedEpisode}
              </h3>
              <p className="text-xs sm:text-sm text-muted max-w-md mb-6 leading-relaxed">
                Премьера {selectedEpisode} серии — <b className="text-white">{currentEpStatus.fullReleaseDate}</b>.<br />
                Серия появится в плеере после выхода.
              </p>
              {firstReleased && (
                <button
                  type="button"
                  onClick={() => onEpisodeChange?.(selectedSeason, firstReleased.episode_number)}
                  className="dx-cta h-11 px-5 rounded-xl text-[13px] font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  Смотреть {firstReleased.episode_number} серию
                </button>
              )}
            </div>
          ) : activeServer === 'dexter_clean' ? (
            <DexterNativePlayer
              key={`native-${seriesSlug}-${selectedSeason}-${selectedEpisode}-${selectedVoice}-${reloadKey}`}
              title={title}
              seriesSlug={seriesSlug}
              imdbId={imdbId}
              season={selectedSeason}
              episode={selectedEpisode}
              episodeName={episodeName}
              seasons={seasons}
              voice={selectedVoice}
              poster={img(poster, 1280)}
              onVoiceChange={handleVoiceChange}
              onPlay={reportPlay}
              onQuality={setVideoHeight}
              onSwitchServer={servers.some((s) => s.id === 'dexter_mirror') ? () => { setServerNotice(''); setActiveServer('dexter_mirror'); } : undefined}
              onPrevEpisode={hasPrev ? () => onEpisodeChange(selectedSeason, selectedEpisode - 1) : null}
              autoStartRef={autoStartRef}
              onAutoNext={(s, e) => { autoStartRef.current = true; onEpisodeChange?.(s, e); }}
            />
          ) : activeServer === 'hdrezka' && rezkaState !== 'ok' ? (
            <div role="status" className="absolute inset-0 flex flex-col items-center justify-center bg-ink-deep text-center px-6">
              <svg viewBox="0 0 24 24" fill="#c8102e" className="w-12 h-12 mb-3" style={{ animation: 'bloodBeat 1.2s ease-in-out infinite' }} aria-hidden="true">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
              </svg>
              <div className="text-[13px] font-bold text-white">Подключаемся к HDRezka…</div>
            </div>
          ) : (
            <iframe
              key={`${activeServer}-${selectedSeason}-${selectedEpisode}-${reloadKey}`}
              ref={iframeRef}
              src={currentServerObj.url}
              title={`${title} — сезон ${selectedSeason}, серия ${selectedEpisode}`}
              className="w-full h-full border-0 absolute inset-0"
              // "*": the mirror page runs in a sandbox (CSP) and so has an opaque origin. A bare
              // "fullscreen" only covers the frame's own address, which that origin never matches,
              // so the browser refused fullscreen ("Disallowed by permissions policy").
              allow="autoplay *; fullscreen *; picture-in-picture *; encrypted-media *"
              allowFullScreen
            />
          )}
        </div>

        {/* Footer: episode navigation + tools */}
        <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-muted min-w-0">
            <Volume2 className="w-3.5 h-3.5 text-blood shrink-0" />
            <span className="sm:truncate">
              {!isSeasonReleased(seriesSlug, selectedSeason)
                ? <span className="text-amber-400/90 font-medium">Серии {selectedSeason} сезона ещё не вышли · Ожидаются скоро</span>
                : !currentEpStatus.isReleased
                  ? <span className="text-amber-400/90 font-medium">Серия выйдет {currentEpStatus.fullReleaseDate}</span>
                  : serverNotice
                    ? <span role="status" className="text-amber-300 font-medium">{serverNotice}</span>
                    : activeServer === 'dexter_clean'
                      ? <>Озвучка: <b className="text-soft">{currentVoiceObj.name}</b></>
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
            <span className="text-xs text-soft font-semibold tabular-nums px-1">
              {selectedEpisode} / {totalEpisodesInSeason}
            </span>
            <button
              onClick={() => hasNext && onEpisodeChange(selectedSeason, selectedEpisode + 1)}
              disabled={!hasNext}
              className={`${iconBtn} ${hasNext ? iconBtnOn : iconBtnOff}`}
              title={!hasNext && !nextEpStatus.isReleased ? `Следующая серия выйдет ${nextEpStatus.releaseDate}` : "Следующая серия"}
              aria-label="Следующая серия"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="w-px h-5 bg-white/10 mx-1" />
            {nativeActive && (
              <div className="relative max-lg:hidden" ref={keysRef}>
                <button
                  type="button"
                  onClick={() => setShowKeys((v) => !v)}
                  aria-expanded={showKeys}
                  className={`${iconBtn} ${iconBtnOn}`}
                  title="Клавиши управления"
                  aria-label="Клавиши управления"
                >
                  <Keyboard className="w-4 h-4" />
                </button>
                {showKeys && (
                  <div className="absolute right-0 bottom-full mb-2 z-[90] w-72 p-4 rounded-2xl bg-ink-raised border border-white/10 shadow-2xl animate-fade-in">
                    <div className="text-[13px] font-bold text-white mb-1">Клавиши в плеере</div>
                    <p className="text-xs text-muted mb-3">Работают после клика по видео.</p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
                      {PLAYER_KEYS.map(([keys, what]) => (
                        <React.Fragment key={keys}>
                          <dt><kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/10 text-xs font-semibold text-white whitespace-nowrap">{keys}</kbd></dt>
                          <dd className="text-soft">{what}</dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            )}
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
              className={`${iconBtn} ${theatreMode ? 'bg-blood border-blood text-white cursor-pointer' : iconBtnOn}`}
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
