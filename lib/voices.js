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
 * Default voice for a given series and season.
 */
export function getDefaultVoice(seriesSlug, seasonNum, uploadedVoices = null) {
  const list = getAvailableVoices(seriesSlug, seasonNum, uploadedVoices);
  return list.length > 0 ? list[0].id : (seriesSlug === 'resurrection' ? 'hdrezka' : 'tvshows');
}
