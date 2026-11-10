'use client';

import { useEffect, useState } from 'react';
import { getAllProgress, getLastWatched, subscribeProgress } from '@/lib/watchHistory';
import { getFavorites, getBookmarkedSeries, subscribeFavorites } from '@/lib/favorites';

// Browser-stored state as React state. Empty on the server and on the first client render
// (so hydration matches), then filled and kept current by change events — no polling.
function useStored(read, subscribe, initial) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const update = () => setValue(read());
    update();
    return subscribe(update);
  }, [read, subscribe]);
  return value;
}

const NONE = [];
const EMPTY = {};

/** { 'dexter_s1_e1': { percent, isCompleted, currentTime, … } } */
export const useProgressMap = () => useStored(getAllProgress, subscribeProgress, EMPTY);
/** The episode watched most recently, or null. */
export const useLastWatched = () => useStored(getLastWatched, subscribeProgress, null);
/** Keys of favourite episodes, newest first. */
export const useFavoriteEpisodes = () => useStored(getFavorites, subscribeFavorites, NONE);
/** Slugs of bookmarked series. */
export const useBookmarkedSeries = () => useStored(getBookmarkedSeries, subscribeFavorites, NONE);
