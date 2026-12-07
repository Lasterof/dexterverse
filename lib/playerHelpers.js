// Pure player logic, shared by the player component and its tests. No DOM, no window.

/** Artplayer ships English and Chinese only. */
export const PLAYER_I18N_RU = {
  'Video Info': 'Сведения о видео',
  Close: 'Закрыть',
  'Video Load Failed': 'Видео не загрузилось',
  Volume: 'Громкость',
  Play: 'Смотреть',
  Pause: 'Пауза',
  Rate: 'Скорость',
  Mute: 'Без звука',
  'Show Setting': 'Настройки',
  'Hide Setting': 'Скрыть настройки',
  'Play Speed': 'Скорость',
  'Aspect Ratio': 'Формат кадра',
  Default: 'По умолчанию',
  Normal: 'Обычная',
  Open: 'Открыть',
  'Switch Video': 'Смена видео',
  'Switch Subtitle': 'Субтитры',
  Fullscreen: 'Во весь экран',
  'Exit Fullscreen': 'Выйти из полноэкранного режима',
  'Fullscreen Not Supported': 'Полноэкранный режим недоступен',
  'Last Seen': 'Вы остановились на',
  'Jump Play': 'Продолжить',
  AirPlay: 'AirPlay',
  'AirPlay Not Available': 'AirPlay недоступен'
};

/**
 * Index of the HLS audio track for a voice. The upstream playlists carry
 * [dub, Fox Crime, English] in that order when the names say nothing.
 */
export function pickAudioTrack(tracks, voice) {
  const list = Array.isArray(tracks) ? tracks : [];
  if (list.length === 0) return -1;
  const name = (t) => String(t?.name || '').toLowerCase();
  let idx = 0;
  if (voice === 'fox') {
    idx = list.findIndex((t) => name(t).includes('fox') || t?.name === 'rus1');
    if (idx === -1) idx = 1;
  } else if (voice === 'original') {
    idx = list.findIndex((t) => t?.lang === 'en' || name(t).includes('eng'));
    if (idx === -1) idx = list.length - 1;
  }
  return idx >= 0 && idx < list.length ? idx : 0;
}

/** "1080p" with the marketing name where there is one. */
export function qualityLabel(height) {
  const h = Number(height);
  if (!Number.isFinite(h) || h <= 0) return '';
  if (h >= 2160) return `${h}p 4K`;
  if (h >= 1080) return `${h}p Full HD`;
  if (h >= 720) return `${h}p HD`;
  return `${h}p`;
}

/**
 * Menu entries for the quality setting, best first, "Авто" on top.
 * Returns [] when the stream has one rendition: then there is nothing to choose and no menu.
 */
export function qualityChoices(levels) {
  const seen = new Set();
  const real = (Array.isArray(levels) ? levels : [])
    .map((l, index) => ({ index, height: Number(l?.height) || 0, bitrate: Number(l?.bitrate) || 0 }))
    .filter((l) => l.height > 0)
    .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate)
    .filter((l) => (seen.has(l.height) ? false : seen.add(l.height)));
  if (real.length < 2) return [];
  return [
    { html: 'Авто', level: -1, default: true },
    ...real.map((l) => ({ html: qualityLabel(l.height), level: l.index }))
  ];
}

/** Subtitle tracks the stream really has: a label and a URL each, no duplicates. */
export function subtitleChoices(cc) {
  const seen = new Set();
  const out = [];
  for (const c of Array.isArray(cc) ? cc : []) {
    const url = typeof c?.url === 'string' ? c.url.trim() : '';
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({ label: String(c.lang || c.title || 'Субтитры').trim(), url });
  }
  return out;
}

/** The track to show first: Russian for the original voice, else what the viewer chose last time. */
export function defaultSubtitle(choices, { voice, preferred } = {}) {
  if (!choices || choices.length === 0) return null;
  if (preferred === '') return null; // the viewer turned subtitles off
  if (preferred) {
    const same = choices.find((c) => c.label === preferred);
    if (same) return same;
  }
  if (voice !== 'original') return null;
  return choices.find((c) => c.label.toLowerCase().includes('рус')) || choices[0];
}

const TEXT = {
  offline: 'Нет соединения с интернетом. Проверьте сеть и попробуйте ещё раз.',
  gone: 'Эта серия сейчас не открывается в нашем плеере. Откройте её на сервере «Зеркало».',
  missing: 'Этой серии пока нет в нашем плеере. Откройте её на сервере «Зеркало».',
  unavailable: 'Сервер с видео не отвечает. Попробуйте ещё раз или откройте сервер «Зеркало».',
  playback: 'Видео остановилось из-за ошибки. Попробуйте ещё раз: просмотр продолжится с того же места.',
  setup: 'Плеер не запустился в этом браузере. Обновите страницу или откройте сервер «Зеркало».'
};

/** A message a viewer can act on; raw upstream errors never reach the screen. */
export function describeFailure({ kind, status, offline } = {}) {
  let code = kind || 'unavailable';
  if (offline) code = 'offline';
  else if (status === 410) code = 'gone';
  else if (status === 404) code = 'missing';
  if (!TEXT[code]) code = 'unavailable';
  return { code, text: TEXT[code], canRetry: code !== 'gone' && code !== 'missing' };
}

/** Strips inline tags some subtitle files carry (<i>, <font color>…): they would be printed as text. */
export function cleanVtt(vtt) {
  return String(vtt || '').replace(/<\/?(?:i|b|u|em|strong|font)(?:\s+[^>]*)?>/gi, '');
}
