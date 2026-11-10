'use client';

import React from 'react';
import { Info } from 'lucide-react';
import CastCarousel from '@/components/CastCarousel';
import { img } from '@/lib/img';

const CREATORS = {
  dexter: 'Джеймс Манос мл., Клайд Филлипс',
  'new-blood': 'Клайд Филлипс',
  'original-sin': 'Клайд Филлипс',
  resurrection: 'Клайд Филлипс'
};

const CHANNEL = {
  dexter: 'Showtime',
  'new-blood': 'Showtime',
  'original-sin': 'Paramount+ with Showtime',
  resurrection: 'Paramount+ with Showtime'
};

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[150px_1fr] gap-3 py-2.5 border-b border-white/[0.05] text-[13px]">
      <span className="text-[#a3a3ad]">{label}</span>
      <span className="text-white font-medium min-w-0 break-words">{children}</span>
    </div>
  );
}

// "О сериале" — KinoNova detail layout: poster + label/value info grid + cast
export default function SeriesDetails({ series, franchiseItem }) {
  if (!series) return null;
  const castNames = (series.cast || []).slice(0, 5).map((c) => c.name).join(', ');

  return (
    <section className="w-full mb-12 kn-surface rounded-3xl p-4 sm:p-6 lg:p-8">
      <div className="flex items-center gap-3 mb-6">
        <span className="kn-section-icon"><Info className="w-4 h-4" /></span>
        <h2 className="text-lg sm:text-xl font-bold text-white">О сериале</h2>
      </div>

      <div className="flex flex-col md:flex-row gap-6 lg:gap-10">
        <div className="hidden md:block w-[200px] lg:w-[230px] shrink-0">
          <div className="aspect-[2/3] rounded-2xl overflow-hidden border border-white/10 bg-[#1f1f24]">
            {series.posterPath && (
              <img src={img(series.posterPath, 460)} alt={series.name} loading="lazy" className="w-full h-full object-cover" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-2xl sm:text-3xl font-[900] text-white tracking-tight">{series.name}</h3>
          <p className="text-sm text-[#a3a3ad] mt-1">{series.originalName} • {franchiseItem?.period || series.year}</p>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            {series.rating && (
              <span className="flex items-center gap-1.5 bg-[#f5c518] text-black px-2 py-0.5 rounded-md text-xs font-black">
                <span className="text-[10px]">IMDb</span>{series.rating}
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-white/10 text-white">FULL HD 1080P</span>
            {(series.genres || []).map((g) => (
              <span key={g} className="px-2 py-0.5 rounded-md text-xs font-medium bg-white/[0.05] border border-white/[0.08] text-[#d1d5db] capitalize">{g}</span>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 xl:grid-cols-2 gap-x-10">
            <div>
              <Row label="Создатели">{CREATORS[series.slug] || CREATORS.dexter}</Row>
              <Row label="Канал">{CHANNEL[series.slug] || 'Showtime'}</Row>
              <Row label="Страна">США</Row>
              <Row label="Сезоны">{franchiseItem?.seasons} · {franchiseItem?.episodes}</Row>
            </div>
            <div>
              <Row label="В главных ролях">{castNames || '—'}</Row>
              <Row label="Озвучка">TVShows, HDRezka Studio, LostFilm, NovaFilm, Fox, оригинал</Row>
              <Row label="Субтитры">Русские, английские</Row>
              <Row label="Статус">{franchiseItem?.status || series.status}</Row>
            </div>
          </div>

          <p className="mt-5 text-sm text-[#c9c9d0] leading-relaxed">{series.overview}</p>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-white/[0.06]">
        <CastCarousel cast={series.cast || []} title="Актёры и персонажи" />
      </div>
    </section>
  );
}
