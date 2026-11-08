import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { getEpisodeStatus } from '@/lib/voices';
import { episodePath, findEpisode } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

// Simple in-memory cache for extracted streams (1 hour TTL)
const streamCache = new Map();

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const imdb = (searchParams.get('imdb') || 'tt0773262').trim();
    const series = (searchParams.get('series') || 'dexter').toLowerCase().trim();
    const season = parseInt(searchParams.get('season') || '1', 10);
    const episode = parseInt(searchParams.get('episode') || '1', 10);
    const defaultVoiceParam = series === 'resurrection' ? 'hdrezka' : 'tvshows';
    const voice = (searchParams.get('voice') || defaultVoiceParam).toLowerCase().trim();

    // Action: return uploaded voices for series and season
    const action = searchParams.get('action');

    // Resurrection episodes a viewer can really open: uploaded and past the release gate.
    // The admin bot polls this, so it follows the site's current code without a restart.
    if (action === 'released') {
      const file = ['/var/www/dexterverse_data/telegram_streams.json', path.resolve(process.cwd(), 'data', 'telegram_streams.json')].find((p) => fs.existsSync(p));
      const slug = 'resurrection';
      const seasons = file ? JSON.parse(fs.readFileSync(file, 'utf8'))?.[slug] || {} : {};
      const episodes = Object.entries(seasons).flatMap(([s, eps]) =>
        Object.entries(eps || {})
          .filter(([e, data]) => Object.keys(data || {}).some((k) => k !== 'subtitles') && getEpisodeStatus(slug, Number(s), Number(e)).isReleased)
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
        const tgStreamsPaths = [
          '/var/www/dexterverse_data/telegram_streams.json',
          path.resolve(process.cwd(), 'data', 'telegram_streams.json')
        ];
        for (const p of tgStreamsPaths) {
          if (fs.existsSync(p)) {
            const tgData = JSON.parse(fs.readFileSync(p, 'utf8'));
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
        voices: Array.from(voicesSet)
      });
    }

    // 1. Check Telegram Streams (TG-Streamer) first
    try {
      const tgStreamsPaths = [
        '/var/www/dexterverse_data/telegram_streams.json',
        path.resolve(process.cwd(), 'data', 'telegram_streams.json')
      ];
      for (const p of tgStreamsPaths) {
        if (fs.existsSync(p)) {
          const raw = fs.readFileSync(p, 'utf8');
          const tgData = JSON.parse(raw);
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
      const customPath = path.resolve(process.cwd(), 'data', 'dexterCustomStreams.json');
      if (fs.existsSync(customPath)) {
        const raw = fs.readFileSync(customPath, 'utf8');
        const customData = JSON.parse(raw);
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
      path.join(process.env.USERPROFILE || 'C:\\Users\\sultr', 'Downloads', 'Dexter_TVShows')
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
      return NextResponse.json({ success: false, error: 'Upstream returned ' + res.status }, { status: 502 });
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

    const ep = s.episodes.find((item) => String(item.episode) === String(episode)) || s.episodes[0];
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
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
