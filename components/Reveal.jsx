'use client';

import React, { useEffect, useRef, useState } from 'react';

// Fades a section in the first time it scrolls into view.
// Content is visible without JS and for reduced-motion users (see .dx-reveal in globals.css).
export default function Reveal({ children, className = '' }) {
  const ref = useRef(null);
  const [state, setState] = useState('idle'); // idle (server/no JS) → hidden → shown

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // already on screen: never hide it
    setState('hidden');
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setState('shown'); io.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`dx-reveal ${className}`} data-reveal={state}>
      {children}
    </div>
  );
}
