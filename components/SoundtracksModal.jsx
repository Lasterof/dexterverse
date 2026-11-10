'use client';

import React, { useState } from 'react';
import { X, Music, Play, Pause, Volume2, ExternalLink } from 'lucide-react';
import { SOUNDTRACKS } from '@/data/dexterExtra';

export default function SoundtracksModal({ isOpen, onClose }) {
  const [playingId, setPlayingId] = useState(null);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-xl bg-[#101013] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#a3a3ad] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#f5a623]/20 border border-[#f5a623]/40 flex items-center justify-center text-[#f5a623]">
            <Music className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-[900] text-white">
              Саундтреки сериала
            </h3>
            <p className="text-xs text-[#a3a3ad]">
              Легендарные композиции Дэниела Лихта (Daniel Licht) и Рольфа Кента
            </p>
          </div>
        </div>

        {/* Track List */}
        <div className="space-y-3">
          {SOUNDTRACKS.map((track) => {
            const isPlaying = playingId === track.id;
            return (
              <div
                key={track.id}
                className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                  isPlaying ? 'bg-[#c8102e]/15 border border-[#c8102e]/30' : 'bg-[#18181c] border border-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setPlayingId(isPlaying ? null : track.id)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer shrink-0 ${
                      isPlaying ? 'bg-[#c8102e] text-white' : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
                  </button>

                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                      {track.title}
                    </h4>
                    <p className="text-[11px] text-[#a3a3ad] truncate">
                      {track.artist} · <span className="text-[#ff4b72]">{track.type}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-[#a3a3ad] font-mono">{track.duration}</span>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent('Dexter ' + track.title)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[#a3a3ad] hover:text-white"
                    title="Слушать на YouTube"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Note */}
        <div className="mt-6 pt-4 border-t border-white/[0.08] text-center text-xs text-[#a3a3ad]">
          Музыка Дэниела Лихта удостоена многочисленных наград BMI Film & TV Awards за уникальное сочетание струнных и латиноамериканских ритмов Майами.
        </div>

      </div>
    </div>
  );
}
