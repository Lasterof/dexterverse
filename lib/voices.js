// lib/voices.js
// DexterVerse Voice & Dubbing Catalog per series and season

export const ALL_VOICES = {
  tvshows: {
    id: 'tvshows',
    name: 'TVShows',
    kind: 'Дубляж',
    note: 'Студийный дубляж',
    badge: '1080p'
  },
  hdrezka: {
    id: 'hdrezka',
    name: 'HDRezka Studio',
    kind: 'Закадровый',
    note: 'Студийный многоголосый (18+)',
    badge: '1080p'
  },
  lostfilm: {
    id: 'lostfilm',
    name: 'LostFilm',
    kind: 'Закадровый',
    note: 'Классика LostFilm',
    badge: '1080p'
  },
  jaskier: {
    id: 'jaskier',
    name: 'Jaskier',
    kind: 'Закадровый',
    note: 'Студийный многоголосый',
    badge: '1080p'
  },
  novafilm: {
    id: 'novafilm',
    name: 'NovaFilm',
    kind: 'Закадровый',
    note: 'Голос С. Бурунова',
    badge: 'Классика'
  },
  multi: {
    id: 'multi',
    name: 'Многоголосый',
    kind: 'Закадровый',
    note: 'Профессиональный закадровый',
    badge: 'Проф.'
  },
  fox: {
    id: 'fox',
    name: 'Fox Crime',
    kind: 'ТВ-эфир',
    note: 'Перевод телеканала',
    badge: 'ТВ'
  },
  newstudio: {
    id: 'newstudio',
    name: 'NewStudio (18+)',
    kind: 'Закадровый',
    note: 'Студийный многоголосый',
    badge: '18+'
  },
  novamedia: {
    id: 'novamedia',
    name: 'NovaMedia',
    kind: 'Закадровый',
    note: 'Студийный многоголосый',
    badge: '1080p'
  },
  wstudio: {
    id: 'wstudio',
    name: 'WStudio (18+)',
    kind: 'Закадровый',
    note: 'Перевод без цензуры',
    badge: '18+'
  },
  le_production: {
    id: 'le_production',
    name: 'LE-Production',
    kind: 'Закадровый',
    note: 'Студийный закадровый',
    badge: '1080p'
  },
  hdrezka_18: {
    id: 'hdrezka_18',
    name: 'HDRezka Studio (18+)',
    kind: 'Закадровый',
    note: 'Студийный перевод без цензуры',
    badge: '18+'
  },
  original: {
    id: 'original',
    name: 'Оригинал с субтитрами',
    kind: 'Оригинал',
    note: 'Английская дорожка + субтитры',
    badge: 'ENG · CC'
  }
};

/**
 * Returns available voice options for a specific series and season.
 * If uploadedVoices array is provided (from telegram_streams.json), dynamically returns only those.
 */
export function getAvailableVoices(seriesSlug, seasonNum, uploadedVoices = null) {
  const s = Number(seasonNum) || 1;
  const slug = (seriesSlug || 'dexter').toLowerCase();

  // If dynamic uploaded voices list is provided from database
  if (Array.isArray(uploadedVoices) && uploadedVoices.length > 0) {
    const list = [];
    for (const vId of uploadedVoices) {
      const lower = vId.toLowerCase().trim();
      if (ALL_VOICES[lower]) {
        list.push(ALL_VOICES[lower]);
      } else {
        list.push({
          id: lower,
          name: vId,
          kind: 'Закадровый',
          note: 'Студийный перевод',
          badge: '1080p'
        });
      }
    }
    return list;
  }

  // Декстер: Воскрешение (Resurrection)
  // Показываем только реально загруженные в базу озвучки
  if (slug === 'resurrection') {
    return [
      ALL_VOICES.hdrezka,
      ALL_VOICES.original
    ];
  }

  // Декстер: Новая кровь (New Blood)
  if (slug === 'new-blood') {
    return [
      ALL_VOICES.tvshows,
      ALL_VOICES.lostfilm,
      ALL_VOICES.original
    ];
  }

  // Декстер: Первородный грех (Original Sin)
  if (slug === 'original-sin') {
    return [
      ALL_VOICES.tvshows,
      ALL_VOICES.hdrezka,
      ALL_VOICES.lostfilm,
      ALL_VOICES.original
    ];
  }

  // Декстер: Оригинал (Dexter) — классические сезоны 1-8
  return [
    ALL_VOICES.tvshows,
    ALL_VOICES.hdrezka,
    ALL_VOICES.lostfilm,
    ALL_VOICES.novafilm,
    ALL_VOICES.multi,
    ALL_VOICES.fox,
    ALL_VOICES.original
  ];
}

/**
 * Checks if a given season is released and has playable episodes.
 */
export function isSeasonReleased(seriesSlug, seasonNum) {
  return true;
}

/**
 * Release schedule and status helper for individual episodes.
 * For Dexter: Resurrection Season 2:
 * - Episodes 1 & 2: Released
 * - Episode 3: Next episode (13 ноября 2026)
 * - Episodes 4-10: Not yet released (every Friday: Nov 20, Nov 27, Dec 4, Dec 11, Dec 18, Dec 25, Jan 1)
 */
export function getEpisodeStatus(seriesSlug, seasonNum, episodeNum) {
  if (seriesSlug === 'resurrection' && Number(seasonNum) === 2) {
    const ep = Number(episodeNum);
    if (ep <= 2) {
      return { isReleased: true, isNext: false };
    }
    const schedule = {
      3: { date: '13 ноября', fullDate: '13 ноября 2026' },
      4: { date: '20 ноября', fullDate: '20 ноября 2026' },
      5: { date: '27 ноября', fullDate: '27 ноября 2026' },
      6: { date: '4 декабря', fullDate: '4 декабря 2026' },
      7: { date: '11 декабря', fullDate: '11 декабря 2026' },
      8: { date: '18 декабря', fullDate: '18 декабря 2026' },
      9: { date: '25 декабря', fullDate: '25 декабря 2026' },
      10: { date: '1 января', fullDate: '1 января 2027' }
    };
    const info = schedule[ep] || { date: 'Скоро', fullDate: 'Ожидается' };
    return {
      isReleased: false,
      isNext: ep === 3,
      releaseDate: info.date,
      fullReleaseDate: info.fullDate
    };
  }
  return { isReleased: true, isNext: false };
}

/**
 * The released episode after this one (next in the season, else first of the next season), or null.
 */
export function nextEpisode(seriesSlug, seasons, season, episode) {
  const nextInSeason = (seasons?.[season] || []).find((e) => e.episode_number === episode + 1);
  const target = nextInSeason || (seasons?.[season + 1] || [])[0];
  if (!target) return null;
  const nextSeason = nextInSeason ? season : season + 1;
  if (!getEpisodeStatus(seriesSlug, nextSeason, target.episode_number).isReleased) return null;
  return { season: nextSeason, episode: target.episode_number, name: target.name };
}

/**
 * Default voice for a given series and season.
 */
export function getDefaultVoice(seriesSlug, seasonNum, uploadedVoices = null) {
  const list = getAvailableVoices(seriesSlug, seasonNum, uploadedVoices);
  return list.length > 0 ? list[0].id : (seriesSlug === 'resurrection' ? 'hdrezka' : 'tvshows');
}
