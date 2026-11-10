'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, AlertCircle, Play, Volume2, Clock } from 'lucide-react';
import { getEpisodeProgress, saveEpisodeProgress, formatTime } from '@/lib/watchHistory';
import { isSeasonReleased, getEpisodeStatus, nextEpisode } from '@/lib/voices';

const UNPLAYABLE_MESSAGE = 'Эта серия сейчас не открывается на нашем сервере. Переключитесь на «Сервер 2» в списке серверов.';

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
  onPlay,
  onAutoNext,
  autoStartRef
}) {
  const containerRef = useRef(null);
  const artInstanceRef = useRef(null);
  const hlsInstanceRef = useRef(null);
  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;
  const [retryCount, setRetryCount] = useState(0);
  const stopNextCountdownRef = useRef(null);
  const onAutoNextRef = useRef(onAutoNext);
  onAutoNextRef.current = onAutoNext;

  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(null);
  const [streamInfo, setStreamInfo] = useState(null);
  const [savedProgress, setSavedProgress] = useState(null);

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
        const epStatus = getEpisodeStatus(seriesSlug, season, episode);
        if (!isSeasonReleased(seriesSlug, season) || !epStatus.isReleased) {
          if (isMounted) {
            setLoading(false);
            setError(null);
          }
          return;
        }

        if (typeof window !== 'undefined') {
          if (!window.Hls) await loadScript('/vendor/hls.min.js');
          if (!window.Artplayer) await loadScript('/vendor/artplayer.js?v=2'); // bump v after editing the vendored file: it is cached 4h by browsers/Cloudflare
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
          if (data.voice && onVoiceChange && data.voice !== voice) {
            onVoiceChange(data.voice);
          }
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
  }, [imdbId, seriesSlug, season, episode, voice, retryCount]);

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
          <svg viewBox="0 0 24 24" fill="#c8102e" style="width:100%;height:100%;filter:drop-shadow(0 0 16px rgba(200, 16, 46,0.8));">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
          </svg>
        </div>
        <div style="font-size:11px;font-weight:900;letter-spacing:0.15em;color:#ff4d6d;text-transform:uppercase;text-shadow:0 0 10px rgba(200, 16, 46,0.5);">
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
    const defaultCcIdx = hasCc 
      ? (allCc.findIndex(c => (c.lang || '').toLowerCase().includes('рус')) !== -1 
          ? allCc.findIndex(c => (c.lang || '').toLowerCase().includes('рус')) 
          : 0)
      : -1;

    const settingsList = [
      {
        html: 'Субтитры',
        width: 250,
        tooltip: isOrigVoice && hasCc ? 'Русские' : (hasCc ? 'Выкл' : 'Выкл'),
        selector: [
          { default: !isOrigVoice || defaultCcIdx === -1, html: 'Выключено', url: '' },
          ...(hasCc ? allCc.map((c, idx) => ({ 
            default: isOrigVoice && (idx === defaultCcIdx), 
            html: c.lang || c.title || 'Субтитры', 
            url: c.url 
          })) : [
            { default: false, html: 'English Subtitles (AI)', url: `/api/subtitles?imdb=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}` }
          ])
        ],
        onSelect: function (item) {
          if (item.url && artInstanceRef.current?.subtitle) {
            artInstanceRef.current.subtitle.switch(item.url, { 
              name: item.html,
              escape: false,
              onVttLoad: function (vtt) {
                return (vtt || '').replace(/<\/?(?:i|b|u|em|strong|font)(?:\s+[^>]*)?>/gi, '');
              },
              style: {
                color: '#ffffff',
                fontSize: '33px',
                fontWeight: '600',
                textShadow: '0 2px 4px rgba(0,0,0,1), 0 0 10px rgba(0,0,0,0.95), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000'
              }
            });
            artInstanceRef.current.subtitle.show = true;
            const ccBtn = containerRef.current?.querySelector('.art-control-cc-subtitles .art-cc-btn');
            if (ccBtn) {
              ccBtn.style.border = '1px solid #c8102e';
              ccBtn.style.background = 'rgba(200, 16, 46,0.25)';
              ccBtn.style.color = '#ff4d6d';
            }
          } else if (artInstanceRef.current?.subtitle) {
            artInstanceRef.current.subtitle.show = false;
            const ccBtn = containerRef.current?.querySelector('.art-control-cc-subtitles .art-cc-btn');
            if (ccBtn) {
              ccBtn.style.border = '1px solid rgba(255,255,255,0.4)';
              ccBtn.style.background = 'transparent';
              ccBtn.style.color = '#ffffff';
            }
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
      theme: '#c8102e',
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
          name: 'cc-subtitles',
          position: 'right',
          html: `<span class="art-cc-btn" style="font-weight:900;font-size:10px;padding:2px 6px;border-radius:4px;border:1px solid ${isOrigVoice && hasCc ? '#c8102e' : 'rgba(255,255,255,0.4)'};background:${isOrigVoice && hasCc ? 'rgba(200, 16, 46,0.25)' : 'transparent'};color:${isOrigVoice && hasCc ? '#ff4d6d' : '#fff'};display:inline-flex;align-items:center;justify-content:center;cursor:pointer;line-height:1.2;transition:all 0.2s ease;">CC</span>`,
          selector: [
            { default: !isOrigVoice || defaultCcIdx === -1, html: 'Выключено', url: '' },
            ...(hasCc ? allCc.map((c, idx) => ({ 
              default: isOrigVoice && (idx === defaultCcIdx), 
              html: c.lang || c.title || 'Субтитры', 
              url: c.url 
            })) : [
              { default: false, html: 'English Subtitles', url: `/api/subtitles?imdb=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}` }
            ])
          ],
          onSelect: function (item) {
            const art = artInstanceRef.current || this;
            if (item.url && art?.subtitle) {
              art.subtitle.switch(item.url, { 
                name: item.html,
                escape: false,
                onVttLoad: function (vtt) {
                  return (vtt || '').replace(/<\/?(?:i|b|u|em|strong|font)(?:\s+[^>]*)?>/gi, '');
                },
                style: {
                  color: '#ffffff',
                  fontSize: '33px',
                  fontWeight: '600',
                  textShadow: '0 2px 4px rgba(0,0,0,1), 0 0 10px rgba(0,0,0,0.95), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000'
                }
              });
              art.subtitle.show = true;
              if (art.notice) {
                art.notice.show = `Субтитры: ${item.html}`;
              }
            } else if (art?.subtitle) {
              art.subtitle.show = false;
              if (art.notice) {
                art.notice.show = 'Субтитры выключены';
              }
            }
            return `<span class="art-cc-btn" style="font-weight:900;font-size:10px;padding:2px 6px;border-radius:4px;border:1px solid ${item.url ? '#c8102e' : 'rgba(255,255,255,0.4)'};background:${item.url ? 'rgba(200, 16, 46,0.25)' : 'transparent'};color:${item.url ? '#ff4d6d' : '#fff'};display:inline-flex;align-items:center;justify-content:center;cursor:pointer;line-height:1.2;transition:all 0.2s ease;">CC</span>`;
          },
          mounted: function ($control) {
            const onDocClick = (e) => {
              if (!$control.contains(e.target)) {
                $control.classList.remove('art-selector-open');
              }
            };
            $control._onDocClick = onDocClick;
            document.addEventListener('click', onDocClick);
            $control.addEventListener('click', (e) => {
              if (!e.target.closest('.art-selector-item')) {
                $control.classList.toggle('art-selector-open');
              } else {
                $control.classList.remove('art-selector-open');
              }
            });
          },
          beforeUnmount: function ($control) {
            if ($control._onDocClick) {
              document.removeEventListener('click', $control._onDocClick);
            }
          }
        }
      ],
      miniProgressBar: false,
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
      escape: false,
      onVttLoad: function (vtt) {
        return (vtt || '').replace(/<\/?(?:i|b|u|em|strong|font)(?:\s+[^>]*)?>/gi, '');
      },
      style: {
        color: '#ffffff',
        fontSize: '33px',
        fontWeight: '600',
        textShadow: '0 2px 4px rgba(0,0,0,1), 0 0 10px rgba(0,0,0,0.95), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000'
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

            // The upstream CDN refuses direct segment URLs (410) for some episodes. The owner wants
            // Server 1 to stay on screen, so say so and let the viewer open the mirror themselves.
            hls.on(window.Hls.Events.ERROR, (_, data) => {
              // Only a definitive 410 before playback started: temporary network errors
              // and mid-episode hiccups keep playing (retries handle them).
              const notStarted = video.readyState < 3 && !video.currentTime;
              if (data.response?.code === 410 && notStarted) setError(UNPLAYABLE_MESSAGE);
            });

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
            video.addEventListener('error', () => setError(UNPLAYABLE_MESSAGE), { once: true });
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

      // Seeking state lock & rollback prevention
      let isSeeking = false;
      let targetSeekPercent = null;
      let seekTimeout = null;

      // Lock played bar and indicator during seeking to prevent premature rollbacks from asynchronous timeupdate
      art.on('setBar', (type, percentage) => {
        if (type === 'played' && isSeeking && targetSeekPercent !== null) {
          const h = art.template?.query?.('.art-progress-played');
          const v = art.template?.query?.('.art-progress-indicator');
          if (h) h.style.width = `${targetSeekPercent * 100}%`;
          if (v) v.style.left = `${targetSeekPercent * 100}%`;
        }
      });

      art.on('seek', (currentTime, targetTime) => {
        isSeeking = true;
        if (art.duration) {
          targetSeekPercent = Math.max(0, Math.min(1, targetTime / art.duration));
          const h = art.template?.query?.('.art-progress-played');
          const v = art.template?.query?.('.art-progress-indicator');
          if (h) h.style.width = `${targetSeekPercent * 100}%`;
          if (v) v.style.left = `${targetSeekPercent * 100}%`;
        }
        clearTimeout(seekTimeout);
        seekTimeout = setTimeout(() => {
          isSeeking = false;
          targetSeekPercent = null;
        }, 3500);
      });

      art.on('video:seeking', () => {
        isSeeking = true;
        if (targetSeekPercent !== null) {
          const h = art.template?.query?.('.art-progress-played');
          const v = art.template?.query?.('.art-progress-indicator');
          if (h) h.style.width = `${targetSeekPercent * 100}%`;
          if (v) v.style.left = `${targetSeekPercent * 100}%`;
        }
      });

      art.on('video:seeked', () => {
        clearTimeout(seekTimeout);
        isSeeking = false;
        targetSeekPercent = null;
        if (art.duration) {
          art.emit('setBar', 'played', art.currentTime / art.duration);
        }
      });

      art.on('ready', () => {
        if (art.template?.$state) {
          art.template.$state.remove();
        }
        if (art.subtitle) {
          art.subtitle.show = Boolean(isOrigVoice && hasCc);
        }

        // Direct pixel-accurate click handler on the progress bar
        const $progress = art.template?.$progress;
        if ($progress) {
          const handleProgressClick = (e) => {
            if (e.target?.closest?.('.art-controls') || !art.duration) return;
            const rect = $progress.getBoundingClientRect();
            if (rect.width <= 0) return;
            const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
            const percent = clickX / rect.width;
            const targetTime = percent * art.duration;

            isSeeking = true;
            targetSeekPercent = percent;

            // Instant visual feedback at exact click point
            const h = art.template?.query?.('.art-progress-played');
            const v = art.template?.query?.('.art-progress-indicator');
            if (h) h.style.width = `${percent * 100}%`;
            if (v) v.style.left = `${percent * 100}%`;

            // Seek video
            art.currentTime = targetTime;
            if (art.video) {
              art.video.currentTime = targetTime;
            }
          };

          $progress.addEventListener('click', handleProgressClick, true);
          $progress._handleProgressClick = handleProgressClick;
        }

        if (autoStartRef?.current) {
          autoStartRef.current = false;
          setIsPlaying(true);
          art.play();
        }
      });

      // Resume playback from saved progress
      let hasResumed = false;
      const initialProgress = getEpisodeProgress(seriesSlug, season, episode);

      art.on('video:canplay', () => {
        if (!hasResumed) {
          hasResumed = true;
          if (initialProgress && initialProgress.currentTime > 10 && !initialProgress.isCompleted) {
            art.currentTime = initialProgress.currentTime;
            if (art.notice) {
              art.notice.show = `Возобновлено с ${formatTime(initialProgress.currentTime)}`;
            }
          }
        }
      });

      let nextTimer = null;
      stopNextCountdownRef.current = () => {
        clearInterval(nextTimer);
        nextTimer = null;
        if (art.layers['next-episode']) art.layers.remove('next-episode');
      };
      const stopNextCountdown = () => stopNextCountdownRef.current?.();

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
            `${title} — ${season} сезон, ${episode} серия`,
            voice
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
          `${title} — ${season} сезон, ${episode} серия`,
          voice
        );

        const next = nextEpisode(seriesSlug, seasons, season, episode);
        if (!next || !onAutoNextRef.current) return;
        let left = 10;
        // A player layer, not React UI: it has to stay visible in fullscreen
        art.layers.add({
          name: 'next-episode',
          style: { position: 'absolute', right: '16px', bottom: '72px', maxWidth: 'calc(100% - 32px)', width: '320px', padding: '14px', borderRadius: '14px', background: 'rgba(9,9,13,.92)', border: '1px solid rgba(255,255,255,.12)', color: '#fff', fontSize: '13px', lineHeight: '1.35', zIndex: 100 },
          html: `<div style="font-size:11px;color:#a3a3ad;font-weight:700">Следующая серия через <span data-left>${left}</span> с</div>
            <div data-name style="margin:4px 0 10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
            <div style="display:flex;gap:8px">
              <button data-act="go" style="flex:1;height:34px;border:0;border-radius:9px;background:#c8102e;color:#fff;font-weight:700;cursor:pointer">Смотреть</button>
              <button data-act="stop" style="flex:1;height:34px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font-weight:700;cursor:pointer">Отмена</button>
            </div>`,
          mounted: ($el) => {
            $el.querySelector('[data-name]').textContent = `${next.season}×${String(next.episode).padStart(2, '0')} · ${next.name || `Серия ${next.episode}`}`;
          },
          click: (_, e) => {
            const act = e.target.closest?.('[data-act]')?.dataset.act;
            if (act === 'go') { stopNextCountdown(); onAutoNextRef.current?.(next.season, next.episode); }
            if (act === 'stop') stopNextCountdown();
          }
        });
        nextTimer = setInterval(() => {
          left -= 1;
          const el = art.layers['next-episode']?.querySelector('[data-left]');
          if (el) el.textContent = left;
          if (left <= 0) { stopNextCountdown(); onAutoNextRef.current?.(next.season, next.episode); }
        }, 1000);
      });

      art.on('play', () => {
        stopNextCountdown(); // user restarted or rewound the episode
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
      stopNextCountdownRef.current?.();
      stopNextCountdownRef.current = null;
      if (artInstanceRef.current) {
        if (artInstanceRef.current.template?.$progress?._handleProgressClick) {
          artInstanceRef.current.template.$progress.removeEventListener(
            'click',
            artInstanceRef.current.template.$progress._handleProgressClick,
            true
          );
        }
        if (artInstanceRef.current.destroy) {
          artInstanceRef.current.destroy(false);
        }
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
      {/* Suppress Artplayer default center white play button & Subtitle styling (1.5x larger, bold) */}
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

        /* Suppress mini progress bar (thin red bottom line) completely */
        .art-video-player.art-mini-progress-bar .art-bottom,
        .art-video-player:not(.art-control-show) .art-bottom {
          opacity: 0 !important;
          pointer-events: none !important;
        }

        .art-video-player .art-subtitle,
        .art-subtitle {
          font-size: clamp(24px, 2.5vw, 36px) !important;
          font-weight: 600 !important;
          line-height: 1.35 !important;
          letter-spacing: 0.015em !important;
          text-shadow: 
            0 2px 4px rgba(0, 0, 0, 1),
            0 0 10px rgba(0, 0, 0, 0.95),
            -1px -1px 0 #000,
            1px -1px 0 #000,
            -1px 1px 0 #000,
            1px 1px 0 #000 !important;
          padding: 0 5% !important;
          bottom: 26px !important;
          transition: bottom 0.25s ease !important;
        }

        .art-video-player.art-control-show .art-subtitle {
          bottom: calc(var(--art-control-height, 50px) + 20px) !important;
        }

        .art-video-player.art-fullscreen .art-subtitle,
        .art-video-player.art-fullscreen-web .art-subtitle {
          font-size: clamp(32px, 3.2vw, 48px) !important;
          bottom: 34px !important;
        }

        .art-video-player.art-fullscreen.art-control-show .art-subtitle,
        .art-video-player.art-fullscreen-web.art-control-show .art-subtitle {
          bottom: 75px !important;
        }

        video::cue {
          font-size: 1.5em !important;
          font-weight: 600 !important;
          line-height: 1.35 !important;
          background-color: rgba(0, 0, 0, 0.65) !important;
          color: #ffffff !important;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.9) !important;
        }

        /* CC Subtitle Selector Popup Menu */
        .art-control-selector {
          position: relative !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
        }

        .art-control-selector .art-selector-list {
          display: flex !important;
          flex-direction: column !important;
          position: absolute !important;
          bottom: calc(var(--art-control-height, 46px) + 6px) !important;
          right: -15px !important;
          left: auto !important;
          background: rgba(14, 14, 20, 0.96) !important;
          backdrop-filter: blur(16px) !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          border-radius: 10px !important;
          box-shadow: 0 12px 36px rgba(0, 0, 0, 0.85), 0 0 20px rgba(200, 16, 46, 0.25) !important;
          padding: 6px !important;
          min-width: 175px !important;
          z-index: 100 !important;
          opacity: 0 !important;
          transform: translateY(8px) scale(0.96) !important;
          pointer-events: none !important;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }

        /* Hover bridge to keep dropdown open during mouse travel */
        .art-control-selector .art-selector-list::after {
          content: '' !important;
          position: absolute !important;
          bottom: -10px !important;
          left: 0 !important;
          right: 0 !important;
          height: 10px !important;
          background: transparent !important;
        }

        .art-control-selector:hover .art-selector-list,
        .art-control-selector.art-selector-open .art-selector-list {
          opacity: 1 !important;
          transform: translateY(0) scale(1) !important;
          pointer-events: auto !important;
        }

        .art-control-selector .art-selector-list .art-selector-item {
          display: flex !important;
          align-items: center !important;
          padding: 8px 14px !important;
          border-radius: 6px !important;
          font-size: 13px !important;
          font-weight: 500 !important;
          color: #d1d5db !important;
          cursor: pointer !important;
          white-space: nowrap !important;
          transition: all 0.15s ease !important;
        }

        .art-control-selector .art-selector-list .art-selector-item:hover {
          background: rgba(200, 16, 46, 0.18) !important;
          color: #ffffff !important;
        }

        .art-control-selector .art-selector-list .art-selector-item.art-current {
          background: rgba(200, 16, 46, 0.25) !important;
          color: #ff335c !important;
          font-weight: 700 !important;
          border-left: 3px solid #c8102e !important;
        }
      `}} />

      {/* Loading Overlay before video stream connects */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0a0a0c]/95 backdrop-blur-md">
          <div className="w-14 h-14 relative mb-3" style={{ animation: 'bloodBeat 1.2s ease-in-out infinite' }}>
            <svg viewBox="0 0 24 24" fill="#c8102e" className="w-full h-full drop-shadow-[0_0_15px_#c8102e]">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
            </svg>
          </div>
          <div className="text-xs uppercase font-black tracking-[0.2em] text-white">
            Инициализация Dexter PRO...
          </div>
          <div className="text-[11px] text-[#a3a3ad] mt-1.5 flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[#ff4d6d]" />
            <span>Подготовка студии: <b className="text-[#ff4d6d]">{voiceLabels[voice] || voice.toUpperCase()}</b></span>
          </div>
        </div>
      )}

      {/* Error Overlay */}
      {error && !loading && (
        <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-[#0a0a0c] p-6 text-center">
          <AlertCircle className="w-12 h-12 text-[#c8102e] mb-3 drop-shadow-[0_0_12px_#c8102e]" />
          <h4 className="text-sm font-bold text-white mb-1">Ошибка подключения к видеопотоку</h4>
          <p className="text-xs text-[#a3a3ad] max-w-md mb-4">{error}</p>
          <button
            onClick={() => {
              setError(null);
              setRetryCount((n) => n + 1);
            }}
            className="px-4 py-2 rounded-xl bg-[#c8102e] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#ff1e4d] transition-all cursor-pointer shadow-lg shadow-[#c8102e]/30"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Перезагрузить поток</span>
          </button>
        </div>
      )}

      {/* Unreleased Season Notice */}
      {!isSeasonReleased(seriesSlug, season) && (
        <div 
          className="absolute inset-0 z-[65] flex flex-col items-center justify-center p-6 text-center overflow-hidden"
          style={{
            backgroundImage: poster ? `url(${poster})` : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}
        >
          <div className="absolute inset-0 bg-[#060607]/92 backdrop-blur-md" />
          <div className="relative z-10 max-w-lg mx-auto flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 shadow-xl shadow-amber-500/10">
              <Clock className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
              {season} сезон • В производстве
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
              {title} — {season} сезон
            </h3>
            <p className="text-xs sm:text-sm text-[#a3a3ad] mb-6 leading-relaxed">
              Серии {season} сезона ещё не загружены и находятся в производстве. Озвучки и видеопотоки появятся сразу после релиза.
            </p>
            {seriesSlug === 'resurrection' && (
              <button
                type="button"
                onClick={() => {
                  if (onSeasonChange) onSeasonChange(2);
                  else if (onEpisodeChange) onEpisodeChange(2, 1);
                  if (onVoiceChange) onVoiceChange('hdrezka');
                }}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#c8102e] to-[#ff2a55] text-white text-sm font-bold flex items-center gap-2.5 hover:brightness-110 transition-all cursor-pointer shadow-xl shadow-[#c8102e]/40"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Смотреть вышедший 2 сезон (серия 1)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Original Dexter Crime Scene / Blood Specimen Cover (Visible before user clicks Play) */}
      {!isPlaying && !loading && !error && isSeasonReleased(seriesSlug, season) && (
        <div 
          onClick={handleStartPlay}
          className="absolute inset-0 z-[1000] cursor-pointer overflow-hidden transition-all duration-500"
          style={{
            backgroundImage: poster ? `url(${poster})` : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center'
          }}
        >
          {/* Dark Red Cinematic Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/70 backdrop-blur-[2px]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(200, 16, 46,0.12)_0%,rgba(0,0,0,0.85)_100%)]" />

          {/* Top Left: Miami Police Evidence Badge */}
          <div className="absolute top-4 left-4 sm:top-6 sm:left-6 max-sm:hidden flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-[#c8102e]/30 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-[#c8102e] animate-ping" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#c8102e]">
              MIAMI METRO HOMICIDE • EVIDENCE ARCHIVE
            </span>
            <span className="text-[10px] text-white/50 hidden sm:inline">•</span>
            <span className="text-[10px] text-white/70 font-mono hidden sm:inline">SPECIMEN #001</span>
          </div>

          {/* Top Right: Quality & No-Ads Badges */}
          <div className="absolute top-2.5 right-2.5 sm:top-6 sm:right-6 flex items-center gap-2">
            <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-md bg-[#c8102e] text-white shadow-md shadow-[#c8102e]/40">
              1080p Full HD
            </span>
            <span className="text-[10px] font-black uppercase px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              0% рекламы
            </span>
          </div>

          {/* Center: Blood Specimen Play Card */}
          {/* Phones have ~200px of height: only the button, the title and the resume time fit */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 max-sm:pt-10 max-sm:pb-2 text-center">
            
            {/* Massive Glowing Neon Blood Play Button */}
            <div 
              className="w-14 h-14 sm:w-24 sm:h-24 shrink-0 rounded-full bg-gradient-to-tr from-[#990022] to-[#c8102e] flex items-center justify-center text-white mb-2 sm:mb-4 transition-all duration-300 transform group-hover:scale-110 cursor-pointer shadow-2xl"
              style={{ animation: 'bloodPulseWave 2s infinite' }}
            >
              <Play className="w-6 h-6 sm:w-11 sm:h-11 fill-white ml-1 sm:ml-1.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]" />
            </div>

            {/* Title & Episode Info */}
            <h2 className="text-[15px] leading-tight sm:text-2xl font-[900] text-white drop-shadow-md mb-1.5 sm:mb-2">
              {title} — {season} сезон, {episode} серия
            </h2>

            {/* Current Active Voice Studio Pill */}
            <div className="max-sm:hidden inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/10 text-xs text-white mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Озвучка: <b className="text-[#ff4d6d]">{voiceLabels[voice] || voice.toUpperCase()}</b></span>
            </div>

            {/* Primary Action Button: "Нажмите для воспроизведения" or "Продолжить просмотр" */}
            <div className={`${savedProgress ? 'flex' : 'max-sm:hidden flex'} text-[11px] sm:text-sm text-white font-extrabold tracking-wider uppercase px-3 py-1 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-[#c8102e]/30 via-[#c8102e]/40 to-[#c8102e]/30 border border-[#c8102e]/60 shadow-lg shadow-[#c8102e]/30 sm:mb-2 transition-all group-hover:scale-105 items-center justify-center gap-2`}>
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>
                {savedProgress 
                  ? `Продолжить с ${formatTime(savedProgress.currentTime)} (${savedProgress.percent}%)` 
                  : 'Нажмите для воспроизведения'}
              </span>
            </div>

            {/* Subtitle placed cleanly BELOW "Нажмите для воспроизведения" as requested */}
            <p className="max-sm:hidden text-[11px] sm:text-xs text-[#9aa0a6] font-medium tracking-wide">
              Смотреть онлайн без рекламы в профессиональном качестве
            </p>

          </div>

          {/* Bottom Ambient Line */}
          <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#c8102e] to-transparent opacity-60" />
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
