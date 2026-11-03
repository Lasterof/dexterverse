'use client';

import React from 'react';
import { Users, ChevronRight, Award } from 'lucide-react';

export default function CastCarousel({ cast = [], title = 'Актёрский состав и персонажи' }) {
  if (!cast || cast.length === 0) return null;

  return (
    <div className="w-full mt-8 mb-10">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg sm:text-xl font-[900] text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#e50938]" />
            {title}
          </h3>
          <p className="text-xs text-[#8a8d98]">
            Культовые образы персонажей полиции Майами и их противников
          </p>
        </div>
        <span className="text-xs text-[#8a8d98] font-medium hidden sm:block">
          {cast.length} актёров
        </span>
      </div>

      {/* Horizontal Scrollable Row */}
      <div className="flex items-start gap-4 overflow-x-auto pb-4 pt-1 no-scrollbar">
        {cast.map((actor) => (
          <div
            key={actor.id}
            className="flex-shrink-0 w-28 sm:w-32 flex flex-col items-center text-center group cursor-pointer"
          >
            {/* Circular Avatar */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-white/10 group-hover:border-[#e50938] transition-all shadow-xl bg-[#14141e] relative mb-2.5">
              {actor.profile_path ? (
                <img
                  src={actor.profile_path}
                  alt={actor.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[#8a8d98] font-bold">
                  {actor.name.slice(0, 2)}
                </div>
              )}
            </div>

            {/* Actor Name */}
            <h4 className="text-xs font-bold text-white group-hover:text-[#ff2a55] transition-colors line-clamp-1 w-full">
              {actor.name}
            </h4>

            {/* Character Name */}
            <p className="text-[11px] text-[#8a8d98] line-clamp-2 w-full mt-0.5 leading-tight">
              {actor.character || 'Персонаж'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
