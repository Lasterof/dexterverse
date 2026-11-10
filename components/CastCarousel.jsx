'use client';

import React, { useRef } from 'react';
import { Users, ChevronLeft, ChevronRight } from 'lucide-react';
import { img } from '@/lib/img';

export default function CastCarousel({ cast = [], title = 'Актёры и персонажи' }) {
  const trackRef = useRef(null);
  if (!cast || cast.length === 0) return null;

  const scroll = (dir) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon" aria-hidden="true"><Users className="w-4 h-4" /></span>
          <h3 className="text-base sm:text-lg font-bold text-white">
            {title} <span className="text-xs font-semibold text-muted ml-1">{cast.length}</span>
          </h3>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <button onClick={() => scroll(-1)} className="w-10 h-10 rounded-full bg-surface-2 hover:bg-surface-3 border border-white/[0.08] grid place-items-center text-white cursor-pointer" aria-label="Прокрутить актёров назад">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => scroll(1)} className="w-10 h-10 rounded-full bg-surface-2 hover:bg-surface-3 border border-white/[0.08] grid place-items-center text-white cursor-pointer" aria-label="Прокрутить актёров вперёд">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <ul ref={trackRef} tabIndex={0} aria-label="Актёры" className="flex items-start gap-3 sm:gap-4 overflow-x-auto pb-2 no-scrollbar swipe-track rounded-xl">
        {cast.map((actor) => (
          <li key={actor.id} className="shrink-0 w-[92px] sm:w-[108px] flex flex-col items-center text-center snap-start">
            <div className="w-[72px] h-[72px] sm:w-[84px] sm:h-[84px] rounded-full overflow-hidden border-2 border-white/10 bg-surface-2 mb-2">
              {actor.profile_path ? (
                <img src={img(actor.profile_path, 200)} alt="" width={84} height={84} loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full grid place-items-center text-xs text-muted font-bold">{actor.name.slice(0, 2)}</div>
              )}
            </div>
            <h4 className="text-[13px] font-semibold text-white line-clamp-2 leading-tight">{actor.name}</h4>
            <p lang="en" className="text-xs text-muted line-clamp-1 w-full mt-0.5">{actor.character}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
