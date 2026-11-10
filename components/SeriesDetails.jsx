'use client';

import React from 'react';
import { Info } from 'lucide-react';
import CastCarousel from '@/components/CastCarousel';
import { img } from '@/lib/img';
import { getAvailableVoices } from '@/lib/voices';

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
    <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[150px_1fr] gap-3 py-2.5 border-b border-white/[0.05] text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-white font-medium min-w-0 break-words">{children}</dd>
    </div>
  );
}

// "О сериале" — KinoNova detail layout: poster + label/value info grid + cast
export default function SeriesDetails({ series, franchiseItem }) {
  if (!series) return null;
  const castNames = (series.cast || []).slice(0, 5).map((c) => c.name).join(', ');
  // The same list the player offers for this series, so the two never disagree
  const voices = getAvailableVoices(series.slug, 1).map((v) => v.name).join(', ');

  return (
    <section className="w-full mb-12 kn-surface rounded-3xl p-4 sm:p-6 lg:p-8" aria-labelledby="about-title">
      <div className="flex items-center gap-3 mb-6">
        <span className="kn-section-icon" aria-hidden="true"><Info className="w-4 h-4" /></span>
        <h2 id="about-title" className="text-white">О сериале</h2>
      </div>

      <div className="flex flex-col md:flex-row gap-6 lg:gap-10">
        <div className="hidden md:block w-[200px] lg:w-[230px] shrink-0">
          <div className="aspect-[2/3] rounded-2xl overflow-hidden border border-white/10 bg-surface-2">
            {series.posterPath && (
              <img src={img(series.posterPath, 460)} alt={`Постер: ${series.name}`} width={460} height={690} loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} className="w-full h-full object-cover" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-2xl sm:text-3xl font-[900] text-white tracking-tight">{series.name}</h3>
          <p className="text-sm text-muted mt-1">{series.originalName} • {franchiseItem?.period || series.year}</p>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            {series.rating && (
              <span className="flex items-center gap-1.5 bg-imdb text-black px-2 py-0.5 rounded-md text-xs font-black" title={`Рейтинг IMDb: ${series.rating} из 10`}>
                <span className="text-[11px]">IMDb</span>{series.rating}
              </span>
            )}
            {(series.genres || []).map((g) => (
              <span key={g} className="px-2 py-0.5 rounded-md text-xs font-medium bg-white/[0.05] border border-white/[0.08] text-soft capitalize">{g}</span>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 xl:grid-cols-2 gap-x-10">
            <dl className="m-0">
              <Row label="Создатели">{CREATORS[series.slug] || CREATORS.dexter}</Row>
              <Row label="Канал">{CHANNEL[series.slug] || 'Showtime'}</Row>
              <Row label="Страна">США</Row>
              <Row label="Сезоны">{franchiseItem?.seasons} · {franchiseItem?.episodes}</Row>
            </dl>
            <dl className="m-0">
              <Row label="В главных ролях">{castNames || '—'}</Row>
              <Row label="Озвучка">{voices}</Row>
              <Row label="Статус">{franchiseItem?.status || series.status}</Row>
            </dl>
          </div>

          <p className="mt-5 text-sm text-body leading-relaxed">{series.overview}</p>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-white/[0.06]">
        <CastCarousel cast={series.cast || []} title="Актёры и персонажи" />
      </div>
    </section>
  );
}
