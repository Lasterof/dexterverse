// New-episode announcements: text and a link to the site only, never the video.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function pickNew(released, announced) {
  const seen = new Set(announced);
  return released.filter((e) => !seen.has(e.id));
}

export function announcementText(e) {
  const name = e.name && !/^(Серия|Эпизод) \d+$/.test(e.name) ? ` «${esc(e.name)}»` : '';
  return [
    '🔪 <b>Новая серия: Декстер: Воскрешение</b>',
    `${e.season} сезон, ${e.episode} серия${name}`,
    '',
    `<a href="${esc(e.url)}">Смотреть на DexterVerse</a>`
  ].join('\n');
}
