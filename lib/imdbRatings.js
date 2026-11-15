import fs from 'fs';
import path from 'path';
import { getDb } from './db.js';
import { applyRatingsToDexterData } from './ratingsHelper.js';

export { applyRatingsToDexterData };

export const SERIES_IMDB_IDS = {
  dexter: 'tt0773262',
  'new-blood': 'tt14164730',
  'original-sin': 'tt32252772',
  resurrection: 'tt33043892'
};

const GRAPHQL_ENDPOINTS = [
  'https://graphql.imdb.com/',
  'https://caching.graphql.imdb.com/'
];

const GRAPHQL_QUERY = `
  query TitleEpisodesQuery($id: ID!, $first: Int) {
    title(id: $id) {
      id
      ratingsSummary {
        aggregateRating
        voteCount
      }
      episodes {
        episodes(first: $first) {
          edges {
            node {
              id
              series {
                episodeNumber {
                  episodeNumber
                  seasonNumber
                }
              }
              ratingsSummary {
                aggregateRating
                voteCount
              }
            }
          }
        }
      }
    }
  }
`;

/**
 * Fetch ratings for a single series from IMDb's GraphQL endpoint.
 */
export async function fetchSeriesFromImdb(imdbId, options = {}) {
  const { timeoutMs = 8000 } = options;
  let lastError = null;

  for (const endpoint of GRAPHQL_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'x-imdb-client-name': 'imdb-web-next'
        },
        body: JSON.stringify({
          query: GRAPHQL_QUERY,
          variables: { id: imdbId, first: 150 }
        }),
        signal: controller.signal
      });

      clearTimeout(timer);

      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status} from ${endpoint}`);
        continue;
      }

      const json = await res.json();
      if (json.errors && json.errors.length > 0) {
        lastError = new Error(json.errors[0]?.message || 'GraphQL error');
        continue;
      }

      const title = json.data?.title;
      if (!title) {
        lastError = new Error('No title data returned from IMDb');
        continue;
      }

      const episodes = {};
      const edges = title.episodes?.episodes?.edges || [];
      for (const edge of edges) {
        const ep = edge.node;
        const s = ep.series?.episodeNumber?.seasonNumber;
        const e = ep.series?.episodeNumber?.episodeNumber;
        if (s != null && e != null) {
          const key = `${s}_${e}`;
          const agg = ep.ratingsSummary?.aggregateRating;
          episodes[key] = agg != null ? String(Number(agg).toFixed(1)) : null;
        }
      }

      const seriesRating =
        title.ratingsSummary?.aggregateRating != null
          ? String(Number(title.ratingsSummary.aggregateRating).toFixed(1))
          : null;

      return {
        rating: seriesRating,
        voteCount: title.ratingsSummary?.voteCount || 0,
        episodes
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error(`Failed to fetch series ${imdbId} from IMDb`);
}

/**
 * Fetch ratings for all Dexterverse series in parallel.
 */
export async function fetchAllSeriesFromImdb(options = {}) {
  const results = {};
  const entries = Object.entries(SERIES_IMDB_IDS);

  const settled = await Promise.allSettled(
    entries.map(async ([slug, imdbId]) => {
      const data = await fetchSeriesFromImdb(imdbId, options);
      return { slug, data };
    })
  );

  for (let i = 0; i < entries.length; i++) {
    const [slug] = entries[i];
    const outcome = settled[i];
    if (outcome.status === 'fulfilled') {
      results[slug] = outcome.value.data;
    } else {
      console.error(`[IMDb] Error fetching ${slug}:`, outcome.reason?.message);
    }
  }

  return {
    updatedAt: new Date().toISOString(),
    series: results
  };
}


/**
 * Update data/dexterSeries.json on disk with the given ratings.
 */
export function updateDexterSeriesJson(allRatings) {
  const filePath = path.join(process.cwd(), 'data', 'dexterSeries.json');
  if (!fs.existsSync(filePath)) return false;

  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    const updated = applyRatingsToDexterData(data, allRatings.series || allRatings);

    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(updated, null, 2) + '\n', 'utf-8');
    fs.renameSync(tmp, filePath);
    return true;
  } catch (err) {
    console.error('[IMDb] Error updating dexterSeries.json:', err.message);
    return false;
  }
}

// In-memory cache + state
let memoryCache = null;
let lastFetchedAt = 0;
let ongoingRefresh = null;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Save ratings to SQLite meta table.
 */
function saveRatingsToDb(ratingsData) {
  try {
    const db = getDb();
    db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(
      'imdb_ratings_cache',
      JSON.stringify(ratingsData)
    );
  } catch (err) {
    console.error('[IMDb] Failed to save ratings to db:', err.message);
  }
}

/**
 * Load ratings from SQLite meta table.
 */
function loadRatingsFromDb() {
  try {
    const db = getDb();
    const row = db.prepare('SELECT value FROM meta WHERE key = ?').get('imdb_ratings_cache');
    if (row && row.value) {
      return JSON.parse(row.value);
    }
  } catch {}
  return null;
}

/**
 * Refresh ratings from IMDb, saving to DB and updating dexterSeries.json.
 */
async function refreshRatings() {
  if (ongoingRefresh) return ongoingRefresh;

  ongoingRefresh = (async () => {
    try {
      const fresh = await fetchAllSeriesFromImdb();
      // Only commit if we successfully fetched at least some series
      if (fresh && fresh.series && Object.keys(fresh.series).length > 0) {
        // Merge with existing cache if some series failed
        if (memoryCache && memoryCache.series) {
          fresh.series = { ...memoryCache.series, ...fresh.series };
        }
        memoryCache = fresh;
        lastFetchedAt = Date.now();
        saveRatingsToDb(fresh);
        updateDexterSeriesJson(fresh);
      }
      return memoryCache;
    } finally {
      ongoingRefresh = null;
    }
  })();

  return ongoingRefresh;
}

/**
 * Get current ratings, using memory -> db -> IMDb fetch with stale-while-revalidate.
 */
export async function getImdbRatings(options = {}) {
  const { forceRefresh = false, allowStale = true } = options;
  const now = Date.now();

  // If in-memory cache is missing, try loading from db
  if (!memoryCache) {
    const fromDb = loadRatingsFromDb();
    if (fromDb && fromDb.series) {
      memoryCache = fromDb;
      const parsedTime = new Date(fromDb.updatedAt || 0).getTime();
      lastFetchedAt = !isNaN(parsedTime) ? parsedTime : 0;
    }
  }

  const isExpired = !memoryCache || (now - lastFetchedAt > CACHE_TTL_MS);

  if (forceRefresh) {
    return await refreshRatings();
  }

  if (isExpired) {
    if (memoryCache && allowStale) {
      // Trigger background refresh and return stale
      refreshRatings().catch((e) => console.error('[IMDb] Background refresh error:', e.message));
      return memoryCache;
    }
    // No cache at all: must await fresh fetch
    return await refreshRatings();
  }

  return memoryCache;
}
