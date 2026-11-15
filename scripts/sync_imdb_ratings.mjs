#!/usr/bin/env node
// Sync latest episode and series ratings directly from IMDb into SQLite and data/dexterSeries.json
import { getImdbRatings } from '../lib/imdbRatings.js';

async function main() {
  console.log('[sync_imdb_ratings] Starting IMDb rating sync...');
  const start = Date.now();
  const res = await getImdbRatings({ forceRefresh: true });
  const elapsed = ((Date.now() - start) / 1000).toFixed(2);

  console.log(`[sync_imdb_ratings] Sync completed in ${elapsed}s!`);
  console.log(`[sync_imdb_ratings] Updated at: ${res.updatedAt}`);

  for (const [slug, data] of Object.entries(res.series || {})) {
    const epCount = Object.keys(data.episodes || {}).length;
    console.log(`  - ${slug}: series rating = ${data.rating} (${data.voteCount} votes), ${epCount} episodes`);
  }
}

main().catch((err) => {
  console.error('[sync_imdb_ratings] Fatal error:', err);
  process.exit(1);
});
