'use client';

import React from 'react';
import { Sparkles, Calendar, Layers, Play } from 'lucide-react';

export default function FranchiseBanner({ 
  seriesList = [], 
  currentSlug, 
  onSelectSeries 
}) {
  const currentItem = seriesList.find(s => s.slug === currentSlug) || seriesList[0];
  const currentTitle = currentItem?.title || 'Декстер (Оригинал)';

  return (
    <div className="w-full mb-8 sm:mb-12">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-[900] text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e50938] animate-pulse" />
              Вселенная Декстера / Dexter Universe
            </h2>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e50938]/15 border border-[#e50938]/30 text-[11px] font-bold text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff2a55] animate-ping" />
              Открыто: <span className="text-[#ff4b72]">{currentTitle}</span>
            </span>
          </div>
          <p className="text-xs text-[#8a8d98] mt-0.5">
            Выберите сериал или спин-офф франшизы для мгновенного просмотра
          </p>
        </div>
        <span className="text-xs text-[#e50938] font-bold px-2.5 py-1 rounded-lg bg-[#e50938]/10 border border-[#e50938]/20 hidden sm:block">
          4 проекта
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {seriesList.map((item) => {
          const isActive = currentSlug === item.slug;
          return (
            <button
              key={item.slug}
              onClick={() => onSelectSeries(item.slug)}
              className={`text-left p-3.5 sm:p-4 rounded-2xl transition-all relative overflow-hidden group cursor-pointer border ${
                isActive
                  ? 'bg-gradient-to-b from-[#1c1216] to-[#120f12] border-[#e50938] shadow-xl shadow-[#e50938]/20 scale-[1.02]'
                  : 'bg-[#0f0f15]/80 hover:bg-[#14141d] border-white/[0.08] hover:border-white/20'
              }`}
            >
              {/* Active top glow indicator */}
              {isActive && (
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff2a55] via-[#e50938] to-[#ff2a55]" />
              )}

              <div className="flex items-center justify-between gap-1 mb-2">
                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                  isActive
                    ? 'bg-[#e50938] text-white shadow-sm shadow-[#e50938]/50'
                    : 'bg-white/10 text-[#9aa0a6]'
                }`}>
                  {isActive ? `✓ Открыто: ${item.badge}` : item.badge}
                </span>
                <span className="text-[11px] text-[#8a8d98] font-semibold">
                  {item.period}
                </span>
              </div>

              <h3 className={`text-sm sm:text-base font-bold line-clamp-1 transition-colors ${
                isActive ? 'text-white' : 'text-[#d1d5db] group-hover:text-white'
              }`}>
                {item.title}
              </h3>

              <div className="flex items-center gap-2 mt-1 text-[11px] text-[#8a8d98]">
                <span>{item.seasons}</span>
                <span>•</span>
                <span>{item.episodes}</span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs font-bold pt-2 border-t border-white/[0.06]">
                <span className={`text-[11px] ${isActive ? 'text-[#ff4b72]' : 'text-[#8a8d98]'}`}>
                  {item.status}
                </span>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 ${
                  isActive ? 'bg-[#e50938] text-white' : 'bg-white/10 text-white'
                }`}>
                  <Play className="w-3 h-3 fill-white ml-0.5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
