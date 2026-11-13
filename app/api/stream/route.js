import os from 'os';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { getEpisodeStatus, RELEASE_SCHEDULE } from '@/lib/voices';
import { episodePath, findEpisode } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { rateLimit, getClientIp } from '@/lib/rateLimit';
import dexterData from '@/data/dexterSeries.json';

export const dynamic = 'force-dynamic';

// Extracted upstream streams, 1 hour each. Keys are real episodes only, so the map stays small.
const streamCache = new Map();

const TG_STREAM_FILES = ['/var/www/dexterverse_data/telegram_streams.json', path.resolve(process.cwd(), 'data', 'telegram_streams.json')];
const jsonCache = new Map();

// The uploads list is read on every player start: parse it again only when the file changed.
function readJsonCached(file) {
  let stat;
  try { stat = fs.statSync(file); } catch { return null; }
  const hit = jsonCache.get(file);
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.data;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  jsonCache.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, data });
  return data;
}

function getLiveReleasedThrough(series, season) {
  let maxEp = 0;
  try {
    for (const p of TG_STREAM_FILES) {
      const tgData = readJsonCached(p);
      const seasonData = tgData?.[series]?.[String(season)];
      if (seasonData) {
        for (const [eStr, epObj] of Object.entries(seasonData)) {
          if (epObj && typeof epObj === 'object') {
            const hasVideo = Object.keys(epObj).some((k) => k !== 'subtitles');
            if (hasVideo) {
              const eNum = Number(eStr);
              if (eNum > maxEp) maxEp = eNum;
            }
          }
        }
      }
    }
  } catch {}
  const plan = RELEASE_SCHEDULE[series]?.[Number(season)];
  return Math.max(plan?.releasedThrough || 0, maxEp);
}

const bad = (error, status = 400) => NextResponse.json({ success: false, error }, { status });

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const series = (searchParams.get('series') || 'dexter').toLowerCase().trim();
    // `series` picks files and object keys below: only the four known slugs get through.
    if (!Object.hasOwn(dexterData, series)) return bad('Unknown series');
    const seasonParam = searchParams.get('season') || '1';
    const episodeParam = searchParams.get('episode') || '1';
    if (!/^\d{1,2}$/.test(seasonParam) || !/^\d{1,3}$/.test(episodeParam)) return bad('Bad season or episode');
    const season = Number(seasonParam);
    const episode = Number(episodeParam);
    // The id comes from our own catalogue, never from the query: it goes into an upstream URL.
    const imdb = dexterData[series].imdbId;
    const defaultVoiceParam = series === 'resurrection' ? 'hdrezka' : 'tvshows';
    const voiceParam = (searchParams.get('voice') || defaultVoiceParam).toLowerCase().trim();
    const voice = /^[\w-]{1,32}$/.test(voiceParam) ? voiceParam : defaultVoiceParam;

    // Action: return uploaded voices for series and season
    const action = searchParams.get('action');

    if (!rateLimit(`stream:${getClientIp(request)}`, 120, 60_000)) return bad('Too many requests', 429);

    // Action: return live schedule for all ongoing series/seasons
    if (action === 'schedule') {
      const schedule = {};
      for (const [sSlug, sData] of Object.entries(RELEASE_SCHEDULE)) {
        schedule[sSlug] = {};
        for (const seasonStr of Object.keys(sData)) {
          schedule[sSlug][seasonStr] = {
            releasedThrough: getLiveReleasedThrough(sSlug, seasonStr)
          };
        }
      }
      return NextResponse.json({ success: true, schedule });
    }

    // Resurrection episodes a viewer can really open: uploaded and past the release gate.
    // The admin bot polls this, so it follows the site's current code without a restart.
    if (action === 'released') {
      const file = TG_STREAM_FILES.find((p) => fs.existsSync(p));
      const slug = 'resurrection';
      const seasons = file ? readJsonCached(file)?.[slug] || {} : {};
      const episodes = Object.entries(seasons).flatMap(([s, eps]) =>
        Object.entries(eps || {})
          .filter(([e, data]) => Object.keys(data || {}).some((k) => k !== 'subtitles') && getEpisodeStatus(slug, Number(s), Number(e), getLiveReleasedThrough(slug, s)).isReleased)
          .map(([e]) => ({
            id: `${s}x${e}`,
            season: Number(s),
            episode: Number(e),
            name: findEpisode(slug, s, e)?.name || '',
            url: `${SITE_URL}${episodePath(slug, s, e)}`
          }))
      );
      return NextResponse.json({ episodes });
    }

    if (action === 'voices') {
      const voicesSet = new Set();
      try {
        for (const p of TG_STREAM_FILES) {
          const tgData = readJsonCached(p);
          if (tgData) {
            const seasonData = tgData?.[series]?.[String(season)];
            if (seasonData) {
              for (const ep of Object.values(seasonData)) {
                if (typeof ep === 'object' && ep !== null) {
                  for (const k of Object.keys(ep)) {
                    if (k !== 'subtitles') voicesSet.add(k);
                  }
                }
              }
            }
          }
        }
      } catch {}
      return NextResponse.json({
        success: true,
        series,
        season,
        voices: Array.from(voicesSet),
        releasedThrough: getLiveReleasedThrough(series, season)
      });
    }

    if (!findEpisode(series, season, episode)) return bad('Episode not found', 404);
    const liveThrough = getLiveReleasedThrough(series, season);
    if (!getEpisodeStatus(series, season, episode, liveThrough).isReleased) return bad('Episode is not released yet', 404);

    // 1. Check Telegram Streams (TG-Streamer) first
    try {
      for (const p of TG_STREAM_FILES) {
        const tgData = readJsonCached(p);
        if (tgData) {
          const epData = tgData?.[series]?.[String(season)]?.[String(episode)];
          if (epData) {
            // Pick requested voice or find closest available video stream (excluding subtitles)
            let matchedVoice = voice;
            let voiceData = epData[voice];
            if (!voiceData) {
              if (voice === 'original' && epData['original']) {
                matchedVoice = 'original';
                voiceData = epData['original'];
              } else if (epData['hdrezka']) {
                matchedVoice = 'hdrezka';
                voiceData = epData['hdrezka'];
              } else if (epData['tvshows']) {
                matchedVoice = 'tvshows';
                voiceData = epData['tvshows'];
              } else {
                matchedVoice = Object.keys(epData).find(k => k !== 'subtitles');
                voiceData = matchedVoice ? epData[matchedVoice] : null;
              }
            }

            if (voiceData) {
              const epSubtitles = epData.subtitles || {};
              const ccList = [];
              if (Array.isArray(epSubtitles)) {
                ccList.push(...epSubtitles);
              } else if (typeof epSubtitles === 'object') {
                for (const [sKey, sVal] of Object.entries(epSubtitles)) {
                  if (typeof sVal === 'string') {
                    ccList.push({
                      lang: sKey.toLowerCase().includes('en') ? 'English Subtitles' : 'Русские субтитры',
                      url: sVal
                    });
                  } else if (sVal && sVal.url) {
                    ccList.push({
                      lang: sVal.title || (sKey === 'en' ? 'English Subtitles' : 'Русские субтитры'),
                      url: sVal.url
                    });
                  }
                }
              }

              // Auto-detect any static subtitles files on disk
              try {
                const subDir = '/var/www/dexterverse_data/subtitles';
                const diskRu = path.join(subDir, `${series}_${season}_${episode}_ru.vtt`);
                const diskEn = path.join(subDir, `${series}_${season}_${episode}_en.vtt`);
                if (fs.existsSync(diskRu) && !ccList.some(c => c.url?.includes(`${series}_${season}_${episode}_ru`))) {
                  ccList.unshift({ lang: 'Русские субтитры', url: `/subtitles/${series}_${season}_${episode}_ru.vtt` });
                }
                if (fs.existsSync(diskEn) && !ccList.some(c => c.url?.includes(`${series}_${season}_${episode}_en`))) {
                  ccList.push({ lang: 'English Subtitles', url: `/subtitles/${series}_${season}_${episode}_en.vtt` });
                }
              } catch {}

              return NextResponse.json({
                success: true,
                source: 'telegram',
                voice: matchedVoice,
                availableVoices: Object.keys(epData).filter(k => k !== 'subtitles'),
                mp4: `/tgstream/${series}/${season}/${episode}/${matchedVoice}`,
                title: `Декстер — ${season} сезон, ${episode} серия [Telegram 1080p]`,
                subtitles: ccList,
                cc: ccList
              });
            }
          }
        }
      }
    } catch (err) {
      console.error('Error checking telegram streams:', err);
    }

    // 2. Check custom streams JSON
    try {
      const customData = readJsonCached(path.resolve(process.cwd(), 'data', 'dexterCustomStreams.json'));
      if (customData) {
        const epCustom = customData?.[series]?.[String(season)]?.[String(episode)];
        if (epCustom) {
          const voiceCustom = epCustom[voice] || epCustom.streams?.[voice];
          if (voiceCustom && (voiceCustom.hls || voiceCustom.mp4)) {
            let streamMp4 = voiceCustom.mp4;
            let fileExists = true;

            if (voiceCustom.mp4 && (voiceCustom.mp4.includes('/api/video?name=') || voiceCustom.mp4.startsWith('/videos/'))) {
              const fileName = path.basename(voiceCustom.mp4.includes('name=') ? voiceCustom.mp4.split('name=')[1].split('&')[0] : voiceCustom.mp4);
              const localPath = path.resolve(process.cwd(), 'public', 'videos', fileName);
              fileExists = fs.existsSync(localPath);
              if (fileExists) {
                streamMp4 = `/api/video?name=${encodeURIComponent(fileName)}`;
              }
            }

            if (fileExists) {
              return NextResponse.json({
                success: true,
                source: 'custom',
                voice,
                hls: voiceCustom.hls || null,
                mp4: streamMp4 || null,
                title: voiceCustom.title || `Декстер — ${season} сезон, ${episode} серия`,
                subtitles: voiceCustom.subtitles || []
              });
            }
          }
        }
      }
    } catch (err) {
      console.error('Error checking custom streams:', err);
    }

    // 2. Check if local video file exists for this episode & season
    const sPadded = String(season).padStart(2, '0');
    const ePadded = String(episode).padStart(2, '0');
    const possibleNames = [
      `Dexter_S${sPadded}E${ePadded}_TVShows.mp4`,
      `Dexter_S${sPadded}E${ePadded}.mp4`,
      `dexter_s${sPadded}e${ePadded}.mp4`,
      `S${sPadded}E${ePadded}.mp4`
    ];

    const candidateDirs = [
      path.resolve(process.cwd(), 'public', 'videos'),
      '/var/www/dexterverse_data/videos',
      path.join(os.homedir(), 'Downloads', 'Dexter_TVShows')
    ];

    // Local files are original-series TVShows rips only: never serve them for
    // spin-offs (same SxxExx numbering) or when another voice was chosen.
    const localAllowed = series === 'dexter' && voice === 'tvshows';
    for (const dir of localAllowed ? candidateDirs : []) {
      for (const name of possibleNames) {
        if (fs.existsSync(path.resolve(dir, name))) {
          return NextResponse.json({
            success: true,
            source: 'local',
            voice,
            mp4: `/api/video?name=${encodeURIComponent(name)}`,
            title: `Декстер — ${season} сезон, ${episode} серия [TVShows 1080p]`,
            subtitles: []
          });
        }
      }
    }

    // 3. Check in-memory cache for the upstream stream
    const cacheKey = `${imdb}_s${season}_e${episode}`;
    const cached = streamCache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.timestamp < 3600000) {
      return NextResponse.json({
        success: true,
        source: 'cached',
        voice,
        ...cached.data
      });
    }

    // 3. Extract stream metadata from upstream clean endpoint
    const url = `https://api.delivembd.ws/embed/imdb/${encodeURIComponent(imdb)}?season=${season}&episode=${episode}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(6000)
    });

    if (!res.ok) {
      // 410 is passed through: the player tells "gone, use the mirror" from "try again"
      return NextResponse.json({ success: false, error: 'Upstream returned ' + res.status }, { status: res.status === 410 || res.status === 404 ? res.status : 502 });
    }

    const text = await res.text();
    const idx = text.indexOf('makePlayer({');
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Player definition not found' }, { status: 404 });
    }

    const sub = text.substring(idx);
    const end = sub.indexOf('</script>');
    const code = sub.substring(0, end);

    // The upstream page is untrusted. Run its makePlayer({...}) call in an
    // isolated VM context (null-prototype global, no host functions, timeout)
    // and only take back a JSON string; never eval it in the server scope.
    let captured = null;
    try {
      const sandbox = vm.createContext(Object.create(null));
      const prelude = 'var __out = null; function makePlayer(o) { __out = JSON.stringify(o); }\n';
      vm.runInContext(prelude + code, sandbox, { timeout: 500 });
      const out = vm.runInContext('__out', sandbox, { timeout: 50 });
      if (typeof out === 'string' && out.length < 5_000_000) {
        captured = JSON.parse(out);
      }
    } catch (evalErr) {
      return NextResponse.json({ success: false, error: 'Failed to parse stream options' }, { status: 500 });
    }

    if (!captured?.playlist?.seasons) {
      return NextResponse.json({ success: false, error: 'No playlist seasons found' }, { status: 404 });
    }

    const s = captured.playlist.seasons.find((item) => Number(item.season) === Number(season));
    if (!s?.episodes) {
      return NextResponse.json({ success: false, error: `Season ${season} not found` }, { status: 404 });
    }

    // No fallback to another episode: a wrong video under the right title is worse than an error.
    const ep = s.episodes.find((item) => String(item.episode) === String(episode));
    if (!ep || !ep.hls) {
      return NextResponse.json({ success: false, error: `Episode ${episode} not found` }, { status: 404 });
    }

    const resultData = {
      hls: ep.hls,
      audio: ep.audio || { names: ['NovaFilm', 'Fox', 'Eng.Original'], order: [0, 1, 2] },
      cc: ep.cc || [],
      duration: ep.duration || 3200,
      title: ep.title || `Декстер (${season} сезон) - ${episode} серия`
    };

    // Cache the result
    streamCache.set(cacheKey, { timestamp: now, data: resultData });

    return NextResponse.json({
      success: true,
      source: 'live',
      voice,
      ...resultData
    });
  } catch (err) {
    console.error('stream lookup failed:', err);
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return NextResponse.json({ success: false, error: timedOut ? 'Upstream timed out' : 'Stream lookup failed' }, { status: timedOut ? 504 : 500 });
  }
}
