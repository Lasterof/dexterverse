'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { INFO_PAGES } from '@/lib/site';
import { pathForSeries, inPageClick } from '@/lib/seo';
import { FRANCHISE_INFO } from '@/data/dexterExtra';
import { ALL_VOICES } from '@/lib/voices';
import Logo from '@/components/Logo';

const heading = 'text-[13px] font-black uppercase tracking-wider text-white mb-3';
const link = 'inline-block py-1 text-muted hover:text-white transition-colors';

// Every voice the catalogue knows, in the order the player lists them
const VOICE_NAMES = ['tvshows', 'hdrezka', 'lostfilm', 'novafilm', 'multi', 'fox', 'original'].map((id) => ALL_VOICES[id]).filter(Boolean);

export default function Footer({ onSelectSeries }) {
  return (
    <footer className="w-full border-t border-white/[0.07] pt-12 pb-10 text-[13px] text-muted">
      <div className="dexter-container !py-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10 mb-10">
          <div className="col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <img src="/dexter-avatar-64.webp" alt="" width={24} height={24} className="w-6 h-6 rounded-full object-cover border border-blood/40 shrink-0" />
              <Logo className="h-[46px]" />
            </div>
            <p className="leading-relaxed max-w-md">
              Неофициальный фан-портал вселенной «Декстера»: оригинальный сериал, «Новая кровь», «Первородный грех» и «Воскрешение». Все серии с выбором озвучки и без рекламы.
            </p>
            <p className="flex items-center gap-2 text-emerald-300 font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Плеер без всплывающих окон и рекламы казино</span>
            </p>
          </div>

          <nav aria-label="Сериалы и профиль">
            <h2 className={`${heading} !font-sans !tracking-wider`}>Сериалы</h2>
            <ul>
              {FRANCHISE_INFO.map((f) => (
                <li key={f.slug}>
                  <a href={pathForSeries(f.slug)} onClick={inPageClick(() => onSelectSeries(f.slug))} className={link}>
                    {f.title} <span className="text-dim">· {f.period}</span>
                  </a>
                </li>
              ))}
              <li><Link href="/profile" className={link}>Профиль и история</Link></li>
            </ul>
          </nav>

          <div>
            <h2 className={`${heading} !font-sans !tracking-wider`}>Озвучки</h2>
            <ul className="space-y-2 pt-1">
              {VOICE_NAMES.map((v) => (
                <li key={v.id}>{v.name} <span className="text-dim">· {v.kind.toLowerCase()}</span></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/[0.06] flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} DexterVerse. Фан-проект, не связан с правообладателями сериала.</p>
          <nav aria-label="О сайте" className="flex flex-wrap items-center justify-center gap-x-4">
            {INFO_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className={link}>{p.title}</Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
