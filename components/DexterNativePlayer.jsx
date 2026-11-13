'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, AlertCircle, Play, Volume2, Server, RotateCcw } from 'lucide-react';
import { getEpisodeProgress, saveEpisodeProgress, formatTime } from '@/lib/watchHistory';
import { ALL_VOICES, getEpisodeStatus, nextEpisode } from '@/lib/voices';
import { useEpisodeSchedule } from '@/lib/useSchedule';
import { getPlayerPrefs, setPlayerPref } from '@/lib/playerPrefs';
import {
  PLAYER_I18N_RU,
  pickAudioTrack,
  qualityChoices,
  subtitleChoices,
  defaultSubtitle,
  describeFailure,
  cleanVtt
} from '@/lib/playerHelpers';

const SUBTITLE_OPTIONS = {
  type: 'vtt',
  encoding: 'utf-8',
  escape: false,
  onVttLoad: cleanVtt,
  style: { color: '#fff' } // size, weight and outline live in globals.css (.art-subtitle)
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const loaded = new Map();
// Artplayer and hls.js are vendored and loaded only when a player is on screen.
function loadScript(src) {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { loaded.delete(src); reject(new Error(`script ${src}`)); };
      document.body.appendChild(s);
    }));
  }
  return loaded.get(src);
}

/** Resolves once the page has loaded and the browser has a spare moment (at most ~1.5 s after load). */
function pageSettled() {
  return new Promise((resolve) => {
    const idle = () => (window.requestIdleCallback ? window.requestIdleCallback(() => resolve(), { timeout: 1500 }) : setTimeout(resolve, 200));
    if (document.readyState === 'complete') idle();
    else window.addEventListener('load', idle, { once: true });
  });
}

const ccButton = (on) => `<span class="art-cc-btn" data-on="${on}">CC</span>`;

export default function DexterNativePlayer({
  title = 'Декстер',
  seriesSlug = 'dexter',
  imdbId = 'tt0773262',
  season = 1,
  episode = 1,
  episodeName = '',
  seasons = {},
  voice = 'tvshows',
  poster = '',
  onVoiceChange,
  onPlay,
  onAutoNext,
  onPrevEpisode,
  onSwitchServer,
  onQuality,
  autoStartRef
}) {
  const containerRef = useRef(null);
  const artRef = useRef(null);
  const hlsRef = useRef(null);
  const startOverRef = useRef(false);
  // Callbacks change identity on every parent render; the player is built once per stream.
  const cb = useRef({});
  useEffect(() => { cb.current = { onVoiceChange, onPlay, onAutoNext, onPrevEpisode, onQuality }; });

  useEpisodeSchedule();
  const [retryCount, setRetryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [failure, setFailure] = useState(null);
  const [streamInfo, setStreamInfo] = useState(null);
  const [savedProgress, setSavedProgress] = useState(null);

  const episodeLabel = `${title} — ${season} сезон, ${episode} серия`;
  const voiceInfo = ALL_VOICES[voice];

  useEffect(() => {
    const prog = getEpisodeProgress(seriesSlug, season, episode);
    setSavedProgress(prog && prog.currentTime > 10 && !prog.isCompleted ? prog : null);
  }, [seriesSlug, season, episode]);

  // 1. Ask our server where the stream for this episode and voice is
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailure(null);
    setIsPlaying(false);
    setStreamInfo(null);

    (async () => {
      let status;
      try {
        if (!getEpisodeStatus(seriesSlug, season, episode).isReleased) {
          if (alive) setLoading(false);
          return;
        }
        // The player is not needed to paint the page: let the first render finish before fetching it
        await pageSettled();
        if (!alive) return;

        const res = await fetch(
          `/api/stream?imdb=${encodeURIComponent(imdbId)}&series=${encodeURIComponent(seriesSlug)}&season=${season}&episode=${episode}&voice=${encodeURIComponent(voice)}`
        );
        status = res.status;
        const data = await res.json();
        if (!data.success || !(data.hls || data.mp4)) throw new Error(data.error || 'no stream');

        // hls.js is the heavy one (190 KB): fetch it only for an HLS stream
        // hls.js wherever Media Source Extensions exist — also in browsers that can play HLS themselves:
        // only hls.js lets us switch the audio track (voice) and the quality. Without MSE the browser plays it natively.
        const needsHls = !data.mp4 && data.hls && Boolean(window.MediaSource || window.ManagedMediaSource);
        await Promise.all([
          window.Artplayer ? null : loadScript('/vendor/artplayer.js?v=2'), // bump v after editing the vendored file: it is cached 4h by browsers/Cloudflare
          needsHls && !window.Hls ? loadScript('/vendor/hls.min.js?v=2') : null
        ]);
        if (!alive) return;

        setStreamInfo(data);
        setLoading(false);
        if (data.voice && data.voice !== voice) cb.current.onVoiceChange?.(data.voice);
      } catch (err) {
        if (!alive) return;
        console.warn('Stream lookup failed:', err);
        const scriptFailed = String(err?.message || '').startsWith('script ');
        setFailure(describeFailure({ kind: scriptFailed ? 'setup' : undefined, status: scriptFailed ? undefined : status, offline: navigator.onLine === false }));
        setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [imdbId, seriesSlug, season, episode, voice, retryCount]);

  // 2. Build the player for that stream
  useEffect(() => {
    if (!streamInfo || !containerRef.current || !window.Artplayer) return;

    const prefs = getPlayerPrefs();
    const source = streamInfo.hls || streamInfo.mp4;
    const isHls = !streamInfo.mp4 && Boolean(streamInfo.hls);
    const subs = subtitleChoices(streamInfo.cc || streamInfo.subtitles);
    const firstSub = defaultSubtitle(subs, { voice, preferred: prefs.subtitle });
    const rate = SPEEDS.includes(prefs.rate) ? prefs.rate : 1;
    const next = nextEpisode(seriesSlug, seasons, season, episode);
    const fail = (kind, status) => setFailure(describeFailure({ kind, status, offline: navigator.onLine === false }));

    const save = (time) => {
      const art = artRef.current;
      if (!art || !art.duration) return;
      saveEpisodeProgress(seriesSlug, season, episode, time ?? art.currentTime, art.duration, episodeLabel, voice);
    };

    const showSubtitle = (art, choice) => {
      if (choice) {
        art.subtitle.switch(choice.url, { ...SUBTITLE_OPTIONS, name: choice.label });
        art.subtitle.show = true;
      } else {
        art.subtitle.show = false;
        art.notice.show = 'Субтитры выключены';
      }
      setPlayerPref('subtitle', choice ? choice.label : '');
    };

    const settings = [
      {
        name: 'speed',
        html: 'Скорость',
        width: 200,
        tooltip: rate === 1 ? 'Обычная' : `${rate}x`,
        selector: SPEEDS.map((value) => ({ default: value === rate, html: value === 1 ? 'Обычная' : `${value}x`, value })),
        onSelect(item) {
          this.playbackRate = item.value;
          setPlayerPref('rate', item.value);
          return item.html;
        }
      },
      {
        name: 'aspect',
        html: 'Формат кадра',
        width: 220,
        tooltip: 'По умолчанию',
        selector: [
          { default: true, html: 'По умолчанию', value: 'default' },
          { html: '16:9', value: '16:9' },
          { html: '4:3', value: '4:3' }
        ],
        onSelect(item) {
          this.aspectRatio = item.value;
          return item.html;
        }
      }
    ];
    if (next) {
      settings.push({
        name: 'auto-next',
        html: 'Следующая серия сама',
        tooltip: prefs.autoNext === false ? 'Выкл' : 'Вкл',
        switch: prefs.autoNext !== false,
        onSwitch(item) {
          const on = !item.switch;
          setPlayerPref('autoNext', on);
          item.tooltip = on ? 'Вкл' : 'Выкл';
          return on;
        }
      });
    }

    const controls = [];
    if (subs.length > 0) {
      controls.push({
        name: 'cc-subtitles',
        position: 'right',
        index: 25,
        html: ccButton(Boolean(firstSub)),
        selector: [
          { default: !firstSub, html: 'Выключены', url: '' },
          ...subs.map((c) => ({ default: firstSub?.url === c.url, html: c.label, url: c.url }))
        ],
        onSelect(item) {
          showSubtitle(this, item.url ? { url: item.url, label: item.html } : null);
          return ccButton(Boolean(item.url));
        },
        // The list opens on hover; touch screens need a tap
        mounted($control) {
          const onDocClick = (e) => { if (!$control.contains(e.target)) $control.classList.remove('art-selector-open'); };
          $control._onDocClick = onDocClick;
          document.addEventListener('click', onDocClick);
          $control.addEventListener('click', (e) => {
            $control.classList.toggle('art-selector-open', !e.target.closest('.art-selector-item'));
          });
        },
        beforeUnmount($control) {
          document.removeEventListener('click', $control._onDocClick);
        }
      });
    }

    const config = {
      container: containerRef.current,
      url: source,
      type: isHls ? 'm3u8' : 'mp4',
      poster: poster || '',
      theme: '#c8102e',
      lang: 'ru',
      i18n: { ru: PLAYER_I18N_RU },
      volume: 0.8,
      autoplay: false,
      playsInline: true,
      fullscreen: true,
      setting: true,
      hotkey: true,
      airplay: true,          // shown by Safari only when an AirPlay target exists
      autoOrientation: true,  // phones: fullscreen turns to landscape
      fastForward: true,      // phones: hold to play faster
      lock: true,             // phones: lock the controls
      // Not used: our own resume keeps one history for the site and the account
      autoPlayback: false,
      miniProgressBar: false,
      screenshot: false,
      pip: false,
      fullscreenWeb: false,
      playbackRate: false,
      aspectRatio: false,
      settings,
      controls,
      subtitle: firstSub ? { ...SUBTITLE_OPTIONS, url: firstSub.url, name: firstSub.label } : { ...SUBTITLE_OPTIONS, url: '' },
      icons: {
        state: '',
        loading: '<svg viewBox="0 0 24 24" fill="#c8102e" width="48" height="48" style="animation:bloodBeat 1.2s ease-in-out infinite"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>'
      }
    };

    if (isHls) {
      config.customType = {
        m3u8(video, url, player) {
          const Hls = window.Hls;
          if (Hls?.isSupported()) {
            const hls = new Hls({ enableWorker: true, maxBufferLength: 30 });
            hlsRef.current = hls;
            hls.loadSource(url);
            hls.attachMedia(video);

            let networkRetries = 0;
            let mediaRecovered = false;
            hls.on(Hls.Events.ERROR, (_, data) => {
              // The upstream CDN answers 410 for some episodes. Before playback that is final:
              // say so and point to the mirror instead of spinning forever.
              const notStarted = video.readyState < 3 && !video.currentTime;
              if (data.response?.code === 410 && notStarted) return fail('gone', 410);
              if (!data.fatal) return; // hls.js retries the rest on its own
              if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 2) {
                networkRetries += 1;
                hls.startLoad();
              } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRecovered) {
                mediaRecovered = true;
                hls.recoverMediaError();
              } else {
                save();
                fail(notStarted ? 'unavailable' : 'playback', data.response?.code);
              }
            });

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              const track = pickAudioTrack(hls.audioTracks, voice);
              if (track >= 0) hls.audioTrack = track;

              // A quality menu only when the stream really has several renditions
              const choices = qualityChoices(hls.levels);
              if (choices.length > 0) {
                player.setting.update({
                  name: 'quality',
                  html: 'Качество',
                  width: 200,
                  tooltip: 'Авто',
                  selector: choices,
                  onSelect(item) {
                    hls.currentLevel = item.level; // -1 hands the choice back to the player
                    return item.html;
                  }
                });
              }
            });
          } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = url; // Safari plays HLS itself
          } else {
            fail('setup');
          }
        }
      };
    }

    let art;
    try {
      art = new window.Artplayer(config);
    } catch (err) {
      console.error('Artplayer init error:', err);
      fail('setup');
      return;
    }
    artRef.current = art;
    art.playbackRate = rate;

    // Native playback (mp4, Safari HLS) reports failures on the element itself
    art.on('video:error', () => {
      if (hlsRef.current) return; // hls.js reports its own
      save();
      fail(art.currentTime > 0 ? 'playback' : 'unavailable');
    });

    const reportQuality = () => cb.current.onQuality?.(art.video.videoHeight || 0);
    art.on('video:loadedmetadata', reportQuality);
    art.video.addEventListener('resize', reportQuality); // fires when the rendition changes; not among the events Artplayer relays

    art.on('ready', () => {
      art.subtitle.show = Boolean(firstSub);
      // Artplayer labels its controls but builds them from <div>/<i>: without a role the label is ignored
      for (const el of art.template.$player.querySelectorAll('.art-control[aria-label], .art-icon[aria-label]')) {
        el.setAttribute('role', 'button');
      }
      if (autoStartRef?.current) {
        autoStartRef.current = false;
        setIsPlaying(true);
        art.play();
      }
    });

    // Resume where the viewer stopped
    const resumeAt = getEpisodeProgress(seriesSlug, season, episode);
    let resumed = false;
    art.on('video:canplay', () => {
      if (resumed) return;
      resumed = true;
      // Not past the end: another cut of the episode can be shorter, and a seek there would
      // "finish" it and start the next-episode countdown before the viewer pressed play.
      const fits = !art.duration || resumeAt?.currentTime < art.duration - 5;
      if (!startOverRef.current && resumeAt && resumeAt.currentTime > 10 && !resumeAt.isCompleted && fits) {
        art.currentTime = resumeAt.currentTime;
        art.notice.show = `Продолжаем с ${formatTime(resumeAt.currentTime)}`;
      }
    });

    // Progress: every few seconds, on pause and when the tab goes away
    let lastSave = 0;
    art.on('video:timeupdate', () => {
      const now = Date.now();
      if (now - lastSave > 4000 && art.currentTime > 5) {
        lastSave = now;
        save();
      }
    });
    art.on('pause', () => save());
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);

    // "Next episode in 10…" — a player layer, not React UI: it has to stay visible in fullscreen
    let nextTimer = null;
    let started = false;
    const stopNextCountdown = () => {
      clearInterval(nextTimer);
      nextTimer = null;
      if (art.layers['next-episode']) art.layers.remove('next-episode');
    };
    const goNext = () => {
      stopNextCountdown();
      if (next) cb.current.onAutoNext?.(next.season, next.episode);
    };

    art.on('video:ended', () => {
      if (!started) return; // a browser may report "ended" for a seek on a broken file; only a watched episode counts
      save(art.duration);
      if (!next || !cb.current.onAutoNext || getPlayerPrefs().autoNext === false) return;
      let left = 10;
      art.layers.add({
        name: 'next-episode',
        style: { position: 'absolute', right: '16px', bottom: '72px', maxWidth: 'calc(100% - 32px)', width: '320px', padding: '14px', borderRadius: '14px', background: 'rgba(9,9,13,.92)', border: '1px solid rgba(255,255,255,.12)', color: '#fff', fontSize: '13px', lineHeight: '1.35', zIndex: 100 },
        html: `<div role="status" style="font-size:12px;color:#a3a3ad;font-weight:700">Следующая серия через <span data-left>${left}</span> с</div>
          <div data-name style="margin:4px 0 10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
          <div style="display:flex;gap:8px">
            <button type="button" data-act="go" style="flex:1;height:40px;border:0;border-radius:9px;background:#c8102e;color:#fff;font-weight:700;cursor:pointer">Смотреть</button>
            <button type="button" data-act="stop" style="flex:1;height:40px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font-weight:700;cursor:pointer">Отмена</button>
          </div>`,
        mounted: ($el) => {
          $el.querySelector('[data-name]').textContent = `${next.season}×${String(next.episode).padStart(2, '0')} · ${next.name || `Серия ${next.episode}`}`;
        },
        click: (_, e) => {
          const act = e.target.closest?.('[data-act]')?.dataset.act;
          if (act === 'go') goNext();
          if (act === 'stop') stopNextCountdown();
        }
      });
      nextTimer = setInterval(() => {
        left -= 1;
        const el = art.layers['next-episode']?.querySelector('[data-left]');
        if (el) el.textContent = left;
        if (left <= 0) goNext();
      }, 1000);
    });

    art.on('play', () => {
      started = true;
      stopNextCountdown(); // the viewer restarted or rewound the episode
      setIsPlaying(true);
      cb.current.onPlay?.();
    });

    // Keys on top of Artplayer's own (space, arrows). They work once the player was clicked.
    const seekBy = (seconds) => {
      art.currentTime = Math.max(0, Math.min(art.duration || 0, art.currentTime + seconds));
      art.notice.show = `${seconds > 0 ? '+' : '−'}${Math.abs(seconds)} с`;
    };
    art.hotkey.add('KeyK', () => art.toggle());
    art.hotkey.add('KeyJ', () => seekBy(-10));
    art.hotkey.add('KeyL', () => seekBy(10));
    art.hotkey.add('KeyF', () => { art.fullscreen = !art.fullscreen; });
    art.hotkey.add('KeyM', () => {
      art.muted = !art.muted;
      art.notice.show = art.muted ? 'Звук выключен' : 'Звук включён';
    });
    if (subs.length > 0) {
      art.hotkey.add('KeyC', () => {
        if (art.subtitle.show) {
          art.subtitle.show = false;
          art.notice.show = 'Субтитры выключены';
        } else {
          const choice = defaultSubtitle(subs, { voice: 'original', preferred: getPlayerPrefs().subtitle || undefined }) || subs[0];
          art.subtitle.switch(choice.url, { ...SUBTITLE_OPTIONS, name: choice.label });
          art.subtitle.show = true;
        }
        const btn = art.template.$player.querySelector('.art-cc-btn');
        if (btn) btn.dataset.on = String(art.subtitle.show);
      });
    }
    if (next) art.hotkey.add('KeyN', () => goNext());
    for (let n = 0; n <= 9; n++) {
      art.hotkey.add(`Digit${n}`, () => { if (art.duration) art.currentTime = (art.duration * n) / 10; });
    }

    // Lock screen / headset buttons / OS media panel
    if ('mediaSession' in navigator && window.MediaMetadata) {
      const ms = navigator.mediaSession;
      ms.metadata = new window.MediaMetadata({
        title: episodeName ? `${season}×${String(episode).padStart(2, '0')} · ${episodeName}` : `${season} сезон, ${episode} серия`,
        artist: title,
        album: `${season} сезон`,
        artwork: poster ? [{ src: poster }] : []
      });
      const set = (action, handler) => { try { ms.setActionHandler(action, handler); } catch {} };
      set('play', () => art.play());
      set('pause', () => art.pause());
      set('seekbackward', (d) => seekBy(-(d.seekOffset || 10)));
      set('seekforward', (d) => seekBy(d.seekOffset || 10));
      set('seekto', (d) => { if (typeof d.seekTime === 'number') art.currentTime = d.seekTime; });
      set('previoustrack', cb.current.onPrevEpisode ? () => cb.current.onPrevEpisode?.() : null);
      set('nexttrack', next ? () => goNext() : null);
    }

    return () => {
      save();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      clearInterval(nextTimer);
      if ('mediaSession' in navigator) {
        for (const action of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) {
          try { navigator.mediaSession.setActionHandler(action, null); } catch {}
        }
      }
      hlsRef.current?.destroy();
      hlsRef.current = null;
      artRef.current = null;
      art.destroy(false);
    };
    // Rebuilt once per stream, on purpose: the other values belong to the episode the stream was
    // fetched for. A voice change either brings a new stream or switches the audio track below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamInfo]);

  // A voice change inside one multi-audio stream is just another audio track
  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls) return;
    const track = pickAudioTrack(hls.audioTracks, voice);
    if (track >= 0 && hls.audioTrack !== track) {
      hls.audioTrack = track;
      if (artRef.current) artRef.current.notice.show = `Озвучка: ${voiceInfo?.name || voice}`;
    }
  }, [voice, voiceInfo?.name]);

  const startPlay = (fromStart = false) => {
    const art = artRef.current;
    if (!art) return;
    startOverRef.current = fromStart;
    if (fromStart) art.currentTime = 0;
    setIsPlaying(true);
    art.play();
    // The cover is outside Artplayer's element, so Artplayer saw this click as "focus left the player".
    // Give the focus back, or its keyboard shortcuts stay off until the next click on the video.
    setTimeout(() => { if (artRef.current) artRef.current.isFocus = true; }, 0);
  };

  const showCover = !isPlaying && !loading && !failure && streamInfo;

  return (
    <div className={`relative w-full h-full bg-ink-deep overflow-hidden select-none ${!isPlaying ? 'cover-active' : ''}`}>
      {loading && (
        <div role="status" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-ink/95">
          <svg viewBox="0 0 24 24" fill="#c8102e" className="w-12 h-12 mb-3" style={{ animation: 'bloodBeat 1.2s ease-in-out infinite' }} aria-hidden="true">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
          <div className="text-[13px] font-bold text-white">Загружаем серию…</div>
          {voiceInfo && (
            <div className="text-xs text-muted mt-1.5 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-blood-text" aria-hidden="true" />
              <span>Озвучка: <b className="text-white">{voiceInfo.name}</b></span>
            </div>
          )}
        </div>
      )}

      {failure && !loading && (
        <div role="alert" className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-ink p-5 text-center">
          <AlertCircle className="w-10 h-10 sm:w-12 sm:h-12 text-blood-text mb-3" aria-hidden="true" />
          <h3 className="text-[15px] sm:text-base font-bold text-white mb-1">Серия не загрузилась</h3>
          <p className="text-[13px] text-muted max-w-md mb-4 leading-relaxed">{failure.text}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onSwitchServer && failure.code !== 'offline' && (
              <button
                type="button"
                onClick={onSwitchServer}
                className="dx-cta h-11 px-5 rounded-xl text-[13px] font-bold flex items-center gap-2 cursor-pointer"
              >
                <Server className="w-4 h-4" aria-hidden="true" />
                Открыть Сервер 2
              </button>
            )}
            {failure.canRetry && (
              <button
                type="button"
                onClick={() => { setFailure(null); setRetryCount((n) => n + 1); }}
                className="h-11 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[13px] font-bold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                Повторить
              </button>
            )}
          </div>
        </div>
      )}

      {/* Cover until the viewer presses play */}
      {showCover && (
        <div
          className="group absolute inset-0 z-[1000] overflow-hidden"
          style={{ backgroundImage: poster ? `url(${poster})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center' }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/50" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(200,16,46,0.10)_0%,rgba(0,0,0,0.55)_100%)]" />

          <div className="absolute top-4 left-4 sm:top-6 sm:left-6 max-sm:hidden flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/70 border border-blood/30" aria-hidden="true">
            <span className="w-2 h-2 rounded-full bg-blood" />
            <span className="text-[11px] font-black uppercase tracking-widest text-blood-text">Miami Metro Homicide · Evidence</span>
          </div>

          {/* The whole cover is the play button */}
          <button
            type="button"
            onClick={() => startPlay(false)}
            data-cover={savedProgress ? 'resume' : 'play'}
            className="absolute inset-0 flex flex-col items-center justify-center p-4 max-sm:pt-6 max-sm:pb-2 text-center cursor-pointer"
          >
            <span
              className="w-14 h-14 sm:w-24 sm:h-24 shrink-0 rounded-full bg-gradient-to-tr from-[#990022] to-blood grid place-items-center text-white mb-2 sm:mb-4 transition-transform duration-300 group-hover:scale-110 shadow-2xl"
              style={{ animation: 'bloodPulseWave 2s infinite' }}
            >
              <Play className="w-6 h-6 sm:w-11 sm:h-11 fill-white ml-1 sm:ml-1.5" aria-hidden="true" />
            </span>
            <span className="block text-[15px] leading-tight sm:text-2xl font-black text-white drop-shadow-md">
              <span className="sr-only">{savedProgress ? 'Продолжить' : 'Смотреть'}: {title}, </span>
              {season} сезон, {episode} серия{episodeName ? <span className="max-sm:hidden"> · {episodeName}</span> : null}
            </span>
            {voiceInfo && (
              <span className="max-sm:hidden mt-2 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/10 text-[13px] text-white">
                <Volume2 className="w-3.5 h-3.5 text-blood-text" aria-hidden="true" />
                {voiceInfo.name} · {voiceInfo.kind}
              </span>
            )}
            {savedProgress && (
              <span className="mt-2 sm:mt-3 inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-blood/35 border border-blood/60 text-xs sm:text-sm font-bold text-white">
                <Play className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
                Продолжить с {formatTime(savedProgress.currentTime)}
              </span>
            )}
          </button>

          {savedProgress && (
            <button
              type="button"
              onClick={() => startPlay(true)}
              className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 h-10 px-3.5 rounded-xl bg-black/70 hover:bg-black/90 border border-white/15 text-xs sm:text-[13px] font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              С начала
            </button>
          )}

          <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-blood to-transparent opacity-60" aria-hidden="true" />
        </div>
      )}

      {/* Hidden from the keyboard and screen readers while something covers it */}
      <div ref={containerRef} className="w-full h-full" inert={!isPlaying || Boolean(failure)} />
    </div>
  );
}
