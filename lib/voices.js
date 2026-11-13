// lib/voices.js
// DexterVerse Voice & Dubbing Catalog per series and season

export const ALL_VOICES = {
  tvshows: {
    id: 'tvshows',
    name: 'TVShows',
    kind: 'Дубляж',
    note: 'Студийный дубляж',
    badge: ''
  },
  hdrezka: {
    id: 'hdrezka',
    name: 'HDRezka Studio',
    kind: 'Закадровый',
    note: 'Студийный многоголосый (18+)',
    badge: ''
  },
  lostfilm: {
    id: 'lostfilm',
    name: 'LostFilm',
    kind: 'Закадровый',
    note: 'Классика LostFilm',
    badge: ''
  },
  jaskier: {
    id: 'jaskier',
    name: 'Jaskier',
    kind: 'Закадровый',
    note: 'Студийный многоголосый',
    badge: ''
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
    badge: ''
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
    badge: ''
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
          badge: ''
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
 * Seasons that are still airing. One place to edit when an episode comes out:
 * raise `releasedThrough` after the episode is uploaded (the date alone does not open it,
 * because the video has to be on the server first).
 */
export const RELEASE_SCHEDULE = {
  resurrection: {
    2: {
      releasedThrough: 3,
      dates: {
        3: '2026-11-13',
        4: '2026-11-20',
        5: '2026-11-27',
        6: '2026-12-04',
        7: '2026-12-11',
        8: '2026-12-18',
        9: '2026-12-25',
        10: '2027-01-01'
      }
    }
  }
};

let dynamicScheduleOverrides = {};
const scheduleListeners = new Set();

export function setLiveReleasedThrough(seriesSlug, seasonNum, releasedThrough) {
  if (!seriesSlug || !seasonNum || typeof releasedThrough !== 'number') return;
  if (!dynamicScheduleOverrides[seriesSlug]) dynamicScheduleOverrides[seriesSlug] = {};
  if (dynamicScheduleOverrides[seriesSlug][Number(seasonNum)] !== releasedThrough) {
    dynamicScheduleOverrides[seriesSlug][Number(seasonNum)] = releasedThrough;
    scheduleListeners.forEach((fn) => {
      try { fn(); } catch {}
    });
  }
}

export function updateReleaseSchedule(newSchedule) {
  if (newSchedule && typeof newSchedule === 'object') {
    let changed = false;
    for (const [slug, seasons] of Object.entries(newSchedule)) {
      if (!dynamicScheduleOverrides[slug]) dynamicScheduleOverrides[slug] = {};
      for (const [sNum, data] of Object.entries(seasons || {})) {
        const val = typeof data === 'object' ? data?.releasedThrough : data;
        if (typeof val === 'number' && dynamicScheduleOverrides[slug][Number(sNum)] !== val) {
          dynamicScheduleOverrides[slug][Number(sNum)] = val;
          changed = true;
        }
      }
    }
    if (changed) {
      scheduleListeners.forEach((fn) => {
        try { fn(); } catch {}
      });
    }
  }
}

export function subscribeToSchedule(fn) {
  scheduleListeners.add(fn);
  return () => scheduleListeners.delete(fn);
}

const MONTHS_GENITIVE = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/** '2026-11-13' -> { short: '13 ноября', full: '13 ноября 2026' }. Parsed by hand: Date would shift the day across time zones. */
export function formatReleaseDate(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d || !MONTHS_GENITIVE[m - 1]) return { short: 'скоро', full: 'дата уточняется' };
  return { short: `${d} ${MONTHS_GENITIVE[m - 1]}`, full: `${d} ${MONTHS_GENITIVE[m - 1]} ${y}` };
}

/**
 * Whether an episode can be watched, and when it comes out if not.
 * `isNext` marks the first episode that is still to come.
 */
export function getEpisodeStatus(seriesSlug, seasonNum, episodeNum, customReleasedThrough = null) {
  const plan = RELEASE_SCHEDULE[seriesSlug]?.[Number(seasonNum)];
  const ep = Number(episodeNum);
  const dynamicThrough =
    customReleasedThrough ??
    dynamicScheduleOverrides?.[seriesSlug]?.[Number(seasonNum)] ??
    plan?.releasedThrough ??
    999;

  if (!plan || ep <= dynamicThrough) return { isReleased: true, isNext: false };
  const date = formatReleaseDate(plan.dates?.[ep]);
  return {
    isReleased: false,
    isNext: ep === dynamicThrough + 1,
    releaseDate: date.short,
    fullReleaseDate: date.full
  };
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
