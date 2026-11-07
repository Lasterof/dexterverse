'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShieldCheck, Tv, Film } from 'lucide-react';
import { INFO_PAGES } from '@/lib/site';

export default function Footer({ onSelectSeries }) {
  return (
    <footer className="w-full bg-[#09090d] border-t border-white/[0.07] py-12 text-xs text-[#8a8d98]">
      <div className="dexter-container">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          
          {/* Col 1: About */}
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full overflow-hidden border border-[#e50938]/40 shrink-0">
                <img src="/dexter-avatar.png" alt="Dexter" className="w-full h-full object-cover" />
              </div>
              <span className="text-[22px] font-[800] tracking-[-0.5px] text-white">
                Dexter<span className="text-[#e50938]">Verse</span>
              </span>
              <span className="text-[10px] font-[700] text-[#e50938] border border-[#e50938] px-1.5 py-0.5 rounded tracking-wide leading-none uppercase">
                TVShows
              </span>
            </div>
            <p className="text-xs text-[#8a8d98] leading-relaxed max-w-md">
              Неофициальный фан-портал, посвященный культовой вселенной сериалов «Декстер», «Декстер: Новая кровь», «Декстер: Первородный грех» и «Декстер: Воскрешение». Все сезоны и серии в наивысшем качестве Full HD с выбором любимой озвучки без назойливой рекламы.
            </p>
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-[11px]">
              <ShieldCheck className="w-4 h-4" />
              <span>Защищенный плеер без всплывающих окон и казино</span>
            </div>
          </div>

          {/* Col 2: Fast Navigation */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-white mb-3">
              Сериалы франшизы
            </h4>
            <ul className="space-y-2">
              <li>
                <button 
                  onClick={() => onSelectSeries('dexter')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Декстер (Оригинал 1–8 сезоны)
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onSelectSeries('new-blood')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Декстер: Новая кровь (2021)
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onSelectSeries('original-sin')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Декстер: Первородный грех (2024)
                </button>
              </li>
              <li>
                <button 
                  onClick={() => onSelectSeries('resurrection')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Декстер: Воскрешение (2025)
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Voiceovers & Quality */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-white mb-3">
              Доступные озвучки
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li className="text-white">TVShows (дубляж)</li>
              <li>LostFilm</li>
              <li>NovaFilm</li>
              <li>Fox Crime</li>
              <li>Многоголосый закадровый</li>
              <li>Оригинал + русские и английские субтитры</li>
            </ul>
          </div>

        </div>

        {/* Bottom copyright */}
        <div className="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <p>© {new Date().getFullYear()} DexterVerse — Портал для истинных поклонников Тёмного попутчика.</p>
          <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            {INFO_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className="hover:text-white transition-colors">{p.title}</Link>
            ))}
          </nav>
          <p className="flex items-center gap-1.5">
            Сделано с <Heart className="w-3.5 h-3.5 text-[#e50938] fill-[#e50938]" /> для фанатов сериала
          </p>
        </div>

      </div>
    </footer>
  );
}
