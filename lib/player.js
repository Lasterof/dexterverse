// lib/player.js - Video Balancers and Servers for Dexter Portal

export function getPlayerServers({
  imdbId = 'tt0773262',
  tmdbId = '1405',
  season = 1,
  episode = 1
} = {}) {
  const effectiveImdb = imdbId || 'tt0773262';

  return [
    {
      id: 'dexter_clean',
      name: 'Плеер 1 (Dexter PRO / Без рекламы)',
      badge: 'Full HD 1080p',
      tag: 'Основной',
      desc: 'Наш чистый плеер без рекламы. Включает доступные студии озвучки (LostFilm, NovaFilm, ColdFilm, Оригинал) и субтитры.',
      url: `/api/player/clean?imdb=${encodeURIComponent(effectiveImdb)}&type=tv&season=${season}&episode=${episode}`
    },
    {
      id: 'dexter_mirror',
      name: 'Плеер 2 (Резервное зеркало HD)',
      badge: '1080p Mirror',
      tag: 'Зеркало',
      desc: 'Альтернативный скоростной сервер Kinogram / Embess с чистым потоком.',
      url: `/api/player/clean?imdb=${encodeURIComponent(effectiveImdb)}&type=tv&season=${season}&episode=${episode}&mirror=1`
    },
    {
      id: 'hdrezka',
      name: 'Плеер 3 (HDRezka Studio)',
      badge: '1080p Ultra HD',
      tag: 'HDRezka',
      desc: 'Оригинальный плеер HDRezka. Все озвучки (TVShows, NovaFilm, Fox Crime, HDRezka Studio) и честное Full HD 1080p качество.',
      url: `/api/player/hdrezka?imdb=${encodeURIComponent(effectiveImdb)}&season=${season}&episode=${episode}`
    }
  ];
}
