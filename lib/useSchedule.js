'use client';

import { useState, useEffect } from 'react';
import { subscribeToSchedule } from './voices';

export function useEpisodeSchedule() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    return subscribeToSchedule(() => setVersion((v) => v + 1));
  }, []);
  return version;
}
