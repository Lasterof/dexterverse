const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

/** Episodes of every series by name, plot, or "3x05" / "3 сезон 5". Name matches come first. */
export function searchEpisodes(data, query, limit = 20) {
  const q = norm(query).trim();
  if (q.length < 2) return [];
  const numbered = /(\d{1,2})\s*(?:x|х|×|сезон[а-я]*)\s*(\d{1,2})/.exec(q);
  const words = q.split(/\s+/);
  const found = [];

  for (const [slug, series] of Object.entries(data)) {
    for (const [seasonKey, episodes] of Object.entries(series.seasons || {})) {
      const season = Number(seasonKey);
      for (const ep of episodes || []) {
        const name = norm(ep.name);
        let score = 0;
        if (numbered) {
          if (season === Number(numbered[1]) && ep.episode_number === Number(numbered[2])) score = 3;
        } else if (words.every((w) => name.includes(w))) {
          score = 2;
        } else if (words.every((w) => `${name} ${norm(ep.overview)}`.includes(w))) {
          score = 1;
        }
        if (score) {
          found.push({ slug, seriesName: series.name, season, episode: ep.episode_number, name: ep.name, overview: ep.overview, still_path: ep.still_path, score });
        }
      }
    }
  }
  return found.sort((a, b) => b.score - a.score).slice(0, limit);
}
