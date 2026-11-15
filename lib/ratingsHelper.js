/**
 * Pure function: applies live ratings from API to a clone of dexterSeries data.
 * Safe for use in both Client and Server components (zero node:fs / db dependencies).
 */
export function applyRatingsToDexterData(baseData, liveRatings) {
  if (!liveRatings || typeof liveRatings !== 'object') return baseData;
  const clone = { ...baseData };

  for (const [slug, seriesObj] of Object.entries(clone)) {
    const liveSeries = liveRatings[slug];
    if (!liveSeries) continue;

    const seasonsClone = { ...(seriesObj.seasons || {}) };
    let hasSeasonChanges = false;

    for (const [seasonNum, epList] of Object.entries(seasonsClone)) {
      if (!Array.isArray(epList)) continue;
      let epChanged = false;

      const newEpList = epList.map((ep) => {
        const key = `${seasonNum}_${ep.episode_number}`;
        if (liveSeries.episodes && key in liveSeries.episodes) {
          const liveVal = liveSeries.episodes[key];
          const newVote = liveVal != null ? String(liveVal) : null;
          if (ep.vote_average !== newVote) {
            epChanged = true;
            return { ...ep, vote_average: newVote };
          }
        }
        return ep;
      });

      if (epChanged) {
        seasonsClone[seasonNum] = newEpList;
        hasSeasonChanges = true;
      }
    }

    const newSeriesRating = liveSeries.rating ? String(liveSeries.rating) : seriesObj.rating;
    if (hasSeasonChanges || seriesObj.rating !== newSeriesRating) {
      clone[slug] = {
        ...seriesObj,
        rating: newSeriesRating,
        seasons: seasonsClone
      };
    }
  }

  return clone;
}
