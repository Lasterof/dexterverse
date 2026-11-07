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
 * Only returns voices that are actually available/relevant for that release.
 */
export function getAvailableVoices(seriesSlug, seasonNum) {
  const s = Number(seasonNum) || 1;
  const slug = (seriesSlug || 'dexter').toLowerCase();

  // Декстер: Воскрешение (Resurrection)
  if (slug === 'resurrection') {
    if (s === 2) {
      // 2 сезон: доступны только HDRezka Studio и Оригинал с субтитрами
      return [
        ALL_VOICES.hdrezka,
        ALL_VOICES.original
      ];
    }
    // 1 сезон: пока не загружен / не вышел
    return [];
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
  const s = Number(seasonNum) || 1;
  const slug = (seriesSlug || 'dexter').toLowerCase();
  if (slug === 'resurrection' && s === 1) {
    return false;
  }
  return true;
}

/**
 * Default voice for a given series and season.
 */
export function getDefaultVoice(seriesSlug, seasonNum) {
  const list = getAvailableVoices(seriesSlug, seasonNum);
  return list.length > 0 ? list[0].id : '';
}
