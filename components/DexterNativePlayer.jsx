'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, AlertCircle, Play, Volume2, Clock, ChevronDown, Check, Mic } from 'lucide-react';
import { getEpisodeProgress, saveEpisodeProgress, formatTime } from '@/lib/watchHistory';

export default function DexterNativePlayer({
  title = 'Декстер',
  seriesSlug = 'dexter',
  imdbId = 'tt0773262',
  season = 1,
  episode = 1,
  totalSeasons = 1,
  totalEpisodesInSeason = 12,
  seasons = {},
  voice = 'tvshows',
  poster = '',
  onVoiceChange,
  onEpisodeChange,
  onSeasonChange,
  onPlay
}) {
  const containerRef = useRef(null);
  const artInstanceRef = useRef(null);
  const hlsInstanceRef = useRef(null);
  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;

  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(null);
  const [streamInfo, setStreamInfo] = useState(null);
  const [savedProgress, setSavedProgress] = useState(null);

  const [inPlayerVoiceOpen, setInPlayerVoiceOpen] = useState(false);
  const [inPlayerSeasonOpen, setInPlayerSeasonOpen] = useState(false);
  const inPlayerVoiceRef = useRef(null);
  const inPlayerSeasonRef = useRef(null);

  useEffect(() => {
    const handleInPlayerOutside = (e) => {
      if (inPlayerVoiceRef.current && !inPlayerVoiceRef.current.contains(e.target)) {
        setInPlayerVoiceOpen(false);
      }
      if (inPlayerSeasonRef.current && !inPlayerSeasonRef.current.contains(e.target)) {
        setInPlayerSeasonOpen(false);
      }
    };
    document.addEventListener('mousedown', handleInPlayerOutside);
    return () => document.removeEventListener('mousedown', handleInPlayerOutside);
  }, []);

  // Check saved watch progress
  useEffect(() => {
    const prog = getEpisodeProgress(seriesSlug, season, episode);
    if (prog && prog.currentTime > 10 && !prog.isCompleted) {
      setSavedProgress(prog);
    } else {
      setSavedProgress(null);
    }
  }, [seriesSlug, season, episode]);

  // Helper to dynamically load Artplayer and Hls.js
  const loadScript = (src) => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        return resolve();
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = (err) => reject(err);
      document.body.appendChild(s);
    });
  };

  // 1. Fetch stream metadata
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);
    setIsPlaying(false);

    async function initStream() {
      try {
        if (typeof window !== 'undefined') {
          if (!window.Hls) await loadScript('/vendor/hls.min.js');
          if (!window.Artplayer) await loadScript('/vendor/artplayer.js');
        }

        const res = await fetch(
          `/api/stream?imdb=${encodeURIComponent(imdbId)}&series=${encodeURIComponent(seriesSlug)}&season=${season}&episode=${episode}&voice=${encodeURIComponent(voice)}`
        );
        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error || 'Не удалось получить видеопоток');
        }

        if (isMounted) {
          setStreamInfo(data);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          console.error('DexterNativePlayer init error:', err);
          setError(err.message);
          setLoading(false);
        }
      }
    }

    initStream();

    return () => {
      isMounted = false;
    };
  }, [imdbId, seriesSlug, season, episode, voice]);

  // 2. Initialize Artplayer instance with custom configuration
  useEffect(() => {
    if (!streamInfo || !containerRef.current || typeof window === 'undefined' || !window.Artplayer) {
      return;
    }

    // Destroy existing instances cleanly
    if (artInstanceRef.current && artInstanceRef.current.destroy) {
      artInstanceRef.current.destroy(false);
      artInstanceRef.current = null;
    }
    if (hlsInstanceRef.current && hlsInstanceRef.current.destroy) {
      hlsInstanceRef.current.destroy();
      hlsInstanceRef.current = null;
    }

    const videoSource = streamInfo.hls || streamInfo.mp4;
    const isHls = !streamInfo.mp4 && (streamInfo.hls || videoSource.includes('.m3u8'));
    const allCc = streamInfo.cc || streamInfo.subtitles || [];
    const hasCc = Array.isArray(allCc) && allCc.length > 0;
    const defaultSub = hasCc ? allCc[0] : null;
    const subtitleUrl = defaultSub?.url || null;

    // Custom Dexter Blood Spinner
    const customLoadingHtml = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;">
        <div style="width:48px;height:48px;position:relative;animation:bloodBeat 1.2s ease-in-out infinite;">
          <svg viewBox="0 0 24 24" fill="#e50938" style="width:100%;height:100%;filter:drop-shadow(0 0 16px rgba(229,9,56,0.8));">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
          </svg>
        </div>
        <div style="font-size:11px;font-weight:900;letter-spacing:0.15em;color:#ff4d6d;text-transform:uppercase;text-shadow:0 0 10px rgba(229,9,56,0.5);">
          Тёмный попутчик загружает серию...
        </div>
      </div>
    `;

    // 4 Clean Settings Items requested by user:
    // 1. Субтитры
    // 2. Масштаб
    // 3. Скорость
    // 4. Качество
    const isOrigVoice = voice === 'original';
    const settingsList = [
      {
        html: 'Субтитры',
        width: 250,
        tooltip: isOrigVoice && hasCc ? 'Русские' : (hasCc ? 'Выкл' : 'Выкл'),
        selector: [
          { default: !isOrigVoice, html: 'Выключено', url: '' },
          ...(hasCc ? allCc.map((c, idx) => ({ 
            default: isOrigVoice && (idx === 0 || c.lang.toLowerCase().includes('рус')), 
            html: c.lang || c.title || 'Субтитры', 
            url: c.url 
          })) : [
            { default: false, html: 'English Subtitles (AI)', url: `/api/subtitles?imdb=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}` }
          ])
        ],
        onSelect: function (item) {
          if (item.url && artInstanceRef.current?.subtitle) {
            artInstanceRef.current.subtitle.switch(item.url, { name: item.html });
            artInstanceRef.current.subtitle.show = true;
          } else if (artInstanceRef.current?.subtitle) {
            artInstanceRef.current.subtitle.show = false;
          }
          return item.html;
        }
      },
      {
        html: 'Масштаб',
        width: 200,
        tooltip: 'По умолчанию',
        selector: [
          { default: true, html: 'По умолчанию', value: 'default' },
          { html: '16:9 (Широкий)', value: '16:9' },
          { html: '4:3 (Классика)', value: '4:3' },
          { html: 'Заполнение окна', value: 'cover' }
        ],
        onSelect: function (item) {
          if (artInstanceRef.current) {
            artInstanceRef.current.aspectRatio = item.value;
          }
          return item.html;
        }
      },
      {
        html: 'Скорость',
        width: 200,
        tooltip: '1.0x',
        selector: [
          { html: '0.5x', value: 0.5 },
          { html: '0.75x', value: 0.75 },
          { default: true, html: '1.0x (Норма)', value: 1.0 },
          { html: '1.25x', value: 1.25 },
          { html: '1.5x', value: 1.5 },
          { html: '2.0x', value: 2.0 }
        ],
        onSelect: function (item) {
          if (artInstanceRef.current) {
            artInstanceRef.current.playbackRate = item.value;
          }
          return item.html;
        }
      },
      {
        html: 'Качество',
        width: 200,
        tooltip: '1080p Full HD',
        selector: [
          { default: true, html: '1080p Full HD', value: 0 }
        ],
        onSelect: function (item) {
          return item.html;
        }
      }
    ];

    const artConfig = {
      container: containerRef.current,
      url: videoSource,
      type: isHls ? 'm3u8' : 'mp4',
      poster: poster || '',
      theme: '#e50938',
      volume: 0.8,
      isLive: false,
      muted: false,
      autoplay: false,
      // Removed 3 buttons requested by user:
      screenshot: false, // Убрана камера
      pip: false,        // Убран PiP mode
      fullscreenWeb: false, // Убран Web Fullscreen
      fullscreen: true,  // Стандартный Fullscreen
      setting: true,     // Настройки оставлены
      playbackRate: false, // Перенесено в настройки
      aspectRatio: false,  // Перенесено в настройки
      settings: settingsList,
      controls: [
        {
          position: 'right',
          html: `<span style="font-weight:900;font-size:10px;padding:2px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.4);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;line-height:1.2;">CC</span>`,
          tooltip: 'Субтитры (вкл/выкл)',
          click: function () {
            if (artInstanceRef.current?.subtitle) {
              artInstanceRef.current.subtitle.show = !artInstanceRef.current.subtitle.show;
              artInstanceRef.current.notice.show = artInstanceRef.current.subtitle.show ? 'Субтитры включены' : 'Субтитры выключены';
            }
          }
        }
      ],
      miniProgressBar: true,
      autoPlayback: true,
      hotkey: true,
      icons: {
        state: '',
        loading: customLoadingHtml
      }
    };

    const activeSubUrl = (hasCc ? (isOrigVoice ? (allCc.find(c => c.lang?.toLowerCase().includes('рус'))?.url || allCc[0]?.url) : allCc[0]?.url) : (subtitleUrl || ''));
    artConfig.subtitle = {
      url: activeSubUrl || '',
      type: 'vtt',
      style: {
        color: '#ffffff',
        fontSize: '22px',
        textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,1)'
      },
      encoding: 'utf-8'
    };

    if (isHls) {
      artConfig.customType = {
        m3u8: function (video, url, player) {
          if (window.Hls && window.Hls.isSupported()) {
            if (player.hls) player.hls.destroy();
            const hls = new window.Hls({
              enableWorker: true,
              lowLatencyMode: true,
              maxBufferLength: 30
            });
            hls.loadSource(url);
            hls.attachMedia(video);
            player.hls = hls;
            hlsInstanceRef.current = hls;

            hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
              const tracks = hls.audioTracks || [];
              let targetIdx = 0;
              if (voice === 'fox') {
                targetIdx = tracks.findIndex(t => t.name?.toLowerCase().includes('fox') || t.name === 'rus1');
                if (targetIdx === -1) targetIdx = 1;
              } else if (voice === 'original') {
                targetIdx = tracks.findIndex(t => t.lang === 'en' || t.name?.toLowerCase().includes('eng') || t.name === 'eng2');
                if (targetIdx === -1) targetIdx = tracks.length - 1;
              } else {
                targetIdx = 0;
              }

              if (targetIdx >= 0 && targetIdx < tracks.length) {
                hls.audioTrack = targetIdx;
              }
            });

            player.on('destroy', () => {
              hls.destroy();
            });
          } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = url;
          } else {
            player.notice.show = 'HLS не поддерживается браузером';
          }
        }
      };
    }

    try {
      const art = new window.Artplayer(artConfig);

      // Completely remove default white center play button
      if (art.template?.$state) {
        art.template.$state.remove();
      }

      art.on('ready', () => {
        if (art.template?.$state) {
          art.template.$state.remove();
        }
        if (art.subtitle) {
          art.subtitle.show = Boolean(isOrigVoice && hasCc);
        }
      });

      // Resume playback from saved progress
      let hasResumed = false;
      const initialProgress = getEpisodeProgress(seriesSlug, season, episode);

      art.on('video:canplay', () => {
        if (!hasResumed && initialProgress && initialProgress.currentTime > 10 && !initialProgress.isCompleted) {
          hasResumed = true;
          art.currentTime = initialProgress.currentTime;
          if (art.notice) {
            art.notice.show = `Возобновлено с ${formatTime(initialProgress.currentTime)}`;
          }
        }
      });

      // Throttled periodic progress save (every ~4 seconds)
      let lastSave = 0;
      art.on('video:timeupdate', () => {
        const now = Date.now();
        if (now - lastSave > 4000 && art.currentTime > 5) {
          lastSave = now;
          saveEpisodeProgress(
            seriesSlug,
            season,
            episode,
            art.currentTime,
            art.duration,
            `${title} — ${season} сезон, ${episode} серия`
          );
        }
      });

      art.on('video:ended', () => {
        saveEpisodeProgress(
          seriesSlug,
          season,
          episode,
          art.duration,
          art.duration,
          `${title} — ${season} сезон, ${episode} серия`
        );
      });

      art.on('play', () => {
        setIsPlaying(true);
        if (onPlayRef.current) onPlayRef.current();
      });
      art.on('pause', () => {
        if (art.template?.$state) {
          art.template.$state.remove();
        }
      });

      artInstanceRef.current = art;
    } catch (artErr) {
      console.error('Artplayer init error:', artErr);
      setError('Ошибка инициализации плеера: ' + artErr.message);
    }

    return () => {
      if (artInstanceRef.current && artInstanceRef.current.destroy) {
        artInstanceRef.current.destroy(false);
        artInstanceRef.current = null;
      }
      if (hlsInstanceRef.current && hlsInstanceRef.current.destroy) {
        hlsInstanceRef.current.destroy();
        hlsInstanceRef.current = null;
      }
    };
  }, [streamInfo, poster, imdbId, season, episode]);

  // Handle external voice change
  useEffect(() => {
    if (!hlsInstanceRef.current) return;
    const hls = hlsInstanceRef.current;
    const tracks = hls.audioTracks || [];
    if (!tracks.length) return;

    let targetIdx = 0;
    if (voice === 'fox') {
      targetIdx = tracks.findIndex(t => t.name?.toLowerCase().includes('fox') || t.name === 'rus1');
      if (targetIdx === -1) targetIdx = 1;
    } else if (voice === 'original') {
      targetIdx = tracks.findIndex(t => t.lang === 'en' || t.name?.toLowerCase().includes('eng') || t.name === 'eng2');
      if (targetIdx === -1) targetIdx = tracks.length - 1;
    } else {
      targetIdx = 0;
    }

    if (targetIdx >= 0 && targetIdx < tracks.length) {
      hls.audioTrack = targetIdx;
      if (artInstanceRef.current?.notice) {
        artInstanceRef.current.notice.show = `Озвучка переключена: ${voice.toUpperCase()}`;
      }
    }
  }, [voice]);

  // Handle manual play from custom Dexter cover
  const handleStartPlay = () => {
    setIsPlaying(true);
    if (artInstanceRef.current) {
      artInstanceRef.current.play();
    }
  };

  const voiceLabels = {
    tvshows: 'TVShows (1080p Дубляж)',
    hdrezka: 'HDRezka Studio (1080p)',
    lostfilm: 'LostFilm (1080p)',
    original: 'Оригинал + Субтитры (ENG)',
    novafilm: 'NovaFilm (Голос С. Бурунова)',
    multi: 'Многоголосый закадровый',
    fox: 'Fox Crime (ТВ-эфир)'
  };

  return (
    <div className={`relative aspect-video w-full bg-[#050507] overflow-hidden select-none group ${!isPlaying ? 'cover-active' : ''}`}>
      {/* Top-Left In-Player Floating Overlay (Озвучка и Серии слева сверху прямо на плеере) */}
      <div className="absolute top-3 left-3 z-30 flex items-center gap-2 pointer-events-auto transition-opacity duration-300 opacity-90 hover:opacity-100">
        {/* Voice Selector */}
        <div className="relative" ref={inPlayerVoiceRef}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInPlayerVoiceOpen(!inPlayerVoiceOpen);
              setInPlayerSeasonOpen(false);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0c0c11]/85 hover:bg-[#151520] text-white border border-white/10 backdrop-blur-md shadow-xl cursor-pointer transition-all hover:border-[#e50938]"
            title="Сменить озвучку"
          >
            <Mic className="w-3.5 h-3.5 text-[#e50938]" />
            <span>{voiceLabels[voice] || voice.toUpperCase()}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-white/60 transition-transform ${inPlayerVoiceOpen ? 'rotate-180' : ''}`} />
          </button>

          {inPlayerVoiceOpen && (
            <div 
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-2 w-64 bg-[#12121c]/95 border border-white/10 rounded-2xl shadow-2xl p-1.5 z-40 backdrop-blur-xl"
            >
              <div className="px-3 py-1.5 text-[10px] font-bold text-[#8a8d98] uppercase tracking-wider border-b border-white/[0.06] mb-1">
                Выбор озвучки
              </div>
              <div className="space-y-0.5 max-h-60 overflow-y-auto no-scrollbar">
                {Object.entries(voiceLabels).map(([vKey, vTitle]) => {
                  const isSel = voice === vKey;
                  return (
                    <button
                      key={vKey}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onVoiceChange) onVoiceChange(vKey);
                        setInPlayerVoiceOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[#e50938] text-white font-bold shadow-md shadow-[#e50938]/30'
                          : 'text-[#d1d5db] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {isSel && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                        <span>{vTitle}</span>
                      </div>
                      {isSel && <span className="text-[9px] bg-black/40 px-1.5 py-0.5 rounded font-black">АКТИВНА</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quick Season & Episode Switcher */}
        {totalSeasons > 0 && (
          <div className="relative" ref={inPlayerSeasonRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInPlayerSeasonOpen(!inPlayerSeasonOpen);
                setInPlayerVoiceOpen(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0c0c11]/85 hover:bg-[#151520] text-white border border-white/10 backdrop-blur-md shadow-xl cursor-pointer transition-all hover:border-white/20"
              title="Выбрать сезон и серию"
            >
              <span>{season} сезон, {episode} серия</span>
              <ChevronDown className={`w-3.5 h-3.5 text-white/60 transition-transform ${inPlayerSeasonOpen ? 'rotate-180' : ''}`} />
            </button>

            {inPlayerSeasonOpen && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-2 w-64 bg-[#12121c]/95 border border-white/10 rounded-2xl shadow-2xl p-2 z-40 backdrop-blur-xl max-h-72 overflow-y-auto no-scrollbar"
              >
                {totalSeasons > 1 && (
                  <>
                    <div className="px-2 py-1 text-[10px] font-bold text-[#8a8d98] uppercase tracking-wider border-b border-white/[0.06] mb-1.5">
                      Сезоны
                    </div>
                    <div className="flex flex-wrap gap-1 mb-2">
                      {Array.from({ length: totalSeasons }, (_, i) => i + 1).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onSeasonChange) onSeasonChange(s);
                            else if (onEpisodeChange) onEpisodeChange(s, 1);
                            setInPlayerSeasonOpen(false);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            season === s ? 'bg-[#e50938] text-white shadow' : 'bg-white/5 text-[#8a8d98] hover:text-white'
                          }`}
                        >
                          {s} сезон
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <div className="px-2 py-1 text-[10px] font-bold text-[#8a8d98] uppercase tracking-wider border-b border-white/[0.06] mb-1.5">
                  Серии ({season} сезон)
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {Array.from({ length: totalEpisodesInSeason }, (_, i) => i + 1).map((ep) => (
                    <button
                      key={ep}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onEpisodeChange) onEpisodeChange(season, ep);
                        setInPlayerSeasonOpen(false);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                        episode === ep ? 'bg-[#e50938] text-white shadow' : 'bg-white/5 text-[#d1d5db] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {ep}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {/* Suppress Artplayer default center white play button */}
      <style dangerouslySetInnerHTML={{ __html: `
        .art-video-player .art-state,
        .art-video-player .art-mask .art-state,
        .art-video-player.art-mask-show .art-state,
        .art-mask-show .art-state,
        .art-state {
          display: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
          visibility: hidden !important;
          width: 0 !important;
          height: 0 !important;
        }
      `}} />

      {/* Loading Overlay before video stream connects */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#09090d]/95 backdrop-blur-md">
          <div className="w-14 h-14 relative mb-3" style={{ animation: 'bloodBeat 1.2s ease-in-out infinite' }}>
            <svg viewBox="0 0 24 24" fill="#e50938" className="w-full h-full drop-shadow-[0_0_15px_#e50938]">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
            </svg>
          </div>
          <div className="text-xs uppercase font-black tracking-[0.2em] text-white">
            Инициализация Dexter PRO...
          </div>
          <div className="text-[11px] text-[#8a8d98] mt-1.5 flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[#ff4d6d]" />
            <span>Подготовка студии: <b className="text-[#ff4d6d]">{voiceLabels[voice] || voice.toUpperCase()}</b></span>
          </div>
        </div>
      )}

      {/* Error Overlay */}
      {error && !loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#09090d] p-6 text-center">
          <AlertCircle className="w-12 h-12 text-[#e50938] mb-3 drop-shadow-[0_0_12px_#e50938]" />
          <h4 className="text-sm font-bold text-white mb-1">Ошибка подключения к видеопотоку</h4>
          <p className="text-xs text-[#8a8d98] max-w-md mb-4">{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              setError(null);
            }}
            className="px-4 py-2 rounded-xl bg-[#e50938] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#ff1e4d] transition-all cursor-pointer shadow-lg shadow-[#e50938]/30"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Перезагрузить поток</span>
          </button>
        </div>
      )}

      {/* Original Dexter Crime Scene / Blood Specimen Cover (Visible before user clicks Play) */}
      {!isPlaying && !loading && !error && (
        <div 
          onClick={handleStartPlay}
          className="absolute inset-0 z-[60] cursor-pointer overflow-hidden transition-all duration-500"
          style={{
            backgroundImage: poster ? `url(${poster})` : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}
        >
          {/* Dark Red Cinematic Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/70 backdrop-blur-[2px]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(229,9,56,0.12)_0%,rgba(0,0,0,0.85)_100%)]" />

          {/* Top Left: Miami Police Evidence Badge */}
          <div className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-[#e50938]/30 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-[#e50938] animate-ping" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#e50938]">
              MIAMI METRO HOMICIDE • EVIDENCE ARCHIVE
            </span>
            <span className="text-[10px] text-white/50 hidden sm:inline">•</span>
            <span className="text-[10px] text-white/70 font-mono hidden sm:inline">SPECIMEN #001</span>
          </div>

          {/* Top Right: Quality & No-Ads Badges */}
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2">
            <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-md bg-[#e50938] text-white shadow-md shadow-[#e50938]/40">
              1080p Full HD
            </span>
            <span className="text-[10px] font-black uppercase px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              0% рекламы
            </span>
          </div>

          {/* Center: Blood Specimen Play Card */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
            
            {/* Massive Glowing Neon Blood Play Button */}
            <div 
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-tr from-[#990022] to-[#e50938] flex items-center justify-center text-white mb-4 transition-all duration-300 transform group-hover:scale-110 cursor-pointer shadow-2xl"
              style={{ animation: 'bloodPulseWave 2s infinite' }}
            >
              <Play className="w-9 h-9 sm:w-11 sm:h-11 fill-white ml-1.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]" />
            </div>

            {/* Title & Episode Info */}
            <h2 className="text-xl sm:text-2xl font-[900] text-white drop-shadow-md mb-2">
              {title} — {season} сезон, {episode} серия
            </h2>

            {/* Current Active Voice Studio Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/10 text-xs text-white mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Озвучка: <b className="text-[#ff4d6d]">{voiceLabels[voice] || voice.toUpperCase()}</b></span>
            </div>

            {/* Primary Action Button: "Нажмите для воспроизведения" or "Продолжить просмотр" */}
            <div className="text-xs sm:text-sm text-white font-extrabold tracking-wider uppercase px-4 py-2 rounded-xl bg-gradient-to-r from-[#e50938]/30 via-[#e50938]/40 to-[#e50938]/30 border border-[#e50938]/60 shadow-lg shadow-[#e50938]/30 mb-2 transition-all group-hover:scale-105 flex items-center justify-center gap-2">
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>
                {savedProgress 
                  ? `Продолжить с ${formatTime(savedProgress.currentTime)} (${savedProgress.percent}%)` 
                  : 'Нажмите для воспроизведения'}
              </span>
            </div>

            {/* Subtitle placed cleanly BELOW "Нажмите для воспроизведения" as requested */}
            <p className="text-[11px] sm:text-xs text-[#9aa0a6] font-medium tracking-wide">
              Смотреть онлайн без рекламы в профессиональном качестве
            </p>

          </div>

          {/* Bottom Ambient Line */}
          <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#e50938] to-transparent opacity-60" />
        </div>
      )}

      {/* Native Artplayer DOM Container */}
      <div 
        ref={containerRef} 
        className="w-full h-full"
      />
    </div>
  );
}
