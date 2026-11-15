// lib/player.js - Video Balancers and Servers for Dexter Portal

export function getPlayerServers({
  seriesSlug = 'dexter',
  imdbId = 'tt0773262',
  tmdbId = '1405',
  season = 1,
  episode = 1
} = {}) {
  const effectiveImdb = imdbId || 'tt0773262';

  const cleanServer = {
    id: 'dexter_clean',
    name: 'Наш плеер (Dexter PRO / Без рекламы)',
    badge: 'Full HD 1080p',
    tag: 'Наш плеер',
    desc: 'Наш чистый плеер без рекламы. Включает доступные студии озвучки (LostFilm, NovaFilm, ColdFilm, Оригинал) и субтитры.',
    url: `/api/player/clean?imdb=${encodeURIComponent(effectiveImdb)}&type=tv&season=${season}&episode=${episode}`
  };

  const mirrorServer = {
    id: 'dexter_mirror',
    name: 'Резервное зеркало HD',
    badge: '1080p Mirror',
    tag: 'Зеркало',
    desc: 'Альтернативный скоростной сервер Kinogram / Embess с чистым потоком.',
    url: `/api/player/clean?imdb=${encodeURIComponent(effectiveImdb)}&type=tv&season=${season}&episode=${episode}&mirror=1`
  };

  const rezkaServer = {
    id: 'hdrezka',
    name: 'HDRezka Studio',
    badge: '1080p Ultra HD',
    tag: 'HDRezka',
    desc: 'Оригинальный плеер HDRezka. Все озвучки (TVShows, NovaFilm, Fox Crime, HDRezka Studio) и честное Full HD 1080p качество.',
    url: `/api/player/hdrezka?imdb=${encodeURIComponent(effectiveImdb)}&season=${season}&episode=${episode}`
  };

  if (seriesSlug === 'resurrection') {
    // В Декстере: Воскрешение — наш плеер на 1 месте, HDRezka на 2 месте, Зеркало на 3 месте
    return [cleanServer, rezkaServer, mirrorServer];
  }

  // В оригинальном Декстере, Новой крови и Первородном грехе — HDRezka на 1 месте, Зеркало на 2 месте, наш плеер на 3 месте
  return [rezkaServer, mirrorServer, cleanServer];
}

