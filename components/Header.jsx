'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { BookOpen, BarChart2, LogOut, Users, User, ChevronDown } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { pathForSeries, inPageClick } from '@/lib/seo';

export default function Header({
  currentSlug,
  onSelectSeries,
  onOpenCode,
  seriesList = []
}) {
  const { user, isAdmin, openLoginModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const displayName = user ? (user.name || user.email?.split('@')[0] || 'Профиль') : '';

  return (
    <header className="sticky top-0 z-50 w-full bg-[#0d1a20]/90 backdrop-blur-[14px] border-b border-white/[0.07]">
      <div className="max-w-[1750px] h-[64px] sm:h-[70px] mx-auto px-[var(--page-edge)] flex items-center justify-between gap-3 sm:gap-6">

        {/* Logo + desktop nav */}
        <div className="flex items-center gap-4 sm:gap-10 min-w-0">
          <a
            href={pathForSeries('dexter')}
            onClick={inPageClick(() => onSelectSeries('dexter'))}
            className="flex items-center gap-2 sm:gap-2.5 select-none group cursor-pointer shrink-0"
            aria-label="На главную"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border border-[#e50938]/40 shadow-md shadow-[#e50938]/20 group-hover:border-[#e50938] transition-all shrink-0 bg-[#0d1a20]">
              <img src="/dexter-avatar.png" alt="Dexter" className="w-full h-full object-cover" />
            </div>
            <span className="text-[19px] sm:text-[22px] font-[800] tracking-[-0.5px] text-white">
              Dexter<span className="text-[#e50938]">Verse</span>
            </span>
            <span className="hidden sm:inline text-[10px] font-[700] text-[#e50938] border border-[#e50938] px-1.5 py-0.5 rounded tracking-wide leading-none uppercase">
              Fan
            </span>
          </a>

          <nav className="hidden xl:flex items-center gap-7">
            {seriesList.map((item) => {
              const isActive = currentSlug === item.slug;
              return (
                <a
                  key={item.slug}
                  href={pathForSeries(item.slug)}
                  onClick={inPageClick(() => onSelectSeries(item.slug))}
                  className={`relative whitespace-nowrap text-[14px] font-[500] transition-colors cursor-pointer py-1 ${
                    isActive ? 'text-white' : 'text-[#9aabb3] hover:text-white'
                  }`}
                >
                  {item.short || item.title}
                  {isActive && (
                    <span className="absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-1 h-1 rounded-full bg-white" />
                  )}
                  {item.slug === 'resurrection' && !isActive && (
                    <span className="absolute -top-1.5 -right-3 w-1.5 h-1.5 rounded-full bg-[#e50938] shadow-[0_0_8px_#e50938]" />
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={onOpenCode}
            className="flex items-center gap-1.5 h-[34px] sm:h-[38px] px-2.5 sm:px-3.5 rounded-full text-xs font-bold bg-[#14252d] hover:bg-[#1e333d] text-[#d1d5db] hover:text-white border border-white/[0.07] hover:border-[#e50938]/40 transition-all cursor-pointer"
            title="Кодекс Гарри Моргана"
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#e50938]" />
            <span className="hidden md:inline">Кодекс Гарри</span>
          </button>

          {isAdmin && (
            <Link
              href="/admin/analytics"
              className="w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-full bg-[#14252d] hover:bg-[#1e333d] border border-white/[0.07] grid place-items-center text-white transition-colors"
              title="Аналитика"
            >
              <BarChart2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 h-[34px] sm:h-[38px] pl-1 pr-2 sm:pr-3 rounded-full bg-[#14252d] hover:bg-[#1e333d] border border-white/[0.07] transition-colors cursor-pointer"
              >
                <span className="w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] rounded-full bg-[#e50938] text-white grid place-items-center text-xs font-bold uppercase">
                  {displayName[0]}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-white max-w-[110px] truncate">{displayName}</span>
                <ChevronDown className="w-3 h-3 text-[#9aabb3]" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-[#14252d] border border-white/[0.09] rounded-2xl shadow-2xl p-2 z-50 animate-fade-in">
                  <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                    <div className="text-sm font-bold text-white truncate">{displayName}</div>
                    <div className="text-[11px] text-[#9aabb3] truncate">{user.email}</div>
                  </div>
                  <Link href="/profile" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#d1d5db] hover:text-white hover:bg-white/[0.05]">
                    <User className="w-3.5 h-3.5 text-[#e50938]" /> Профиль и история
                  </Link>
                  {isAdmin && (
                    <>
                      <Link href="/admin/analytics" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#d1d5db] hover:text-white hover:bg-white/[0.05]">
                        <BarChart2 className="w-3.5 h-3.5 text-[#e50938]" /> Аналитика
                      </Link>
                      <Link href="/admin" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#d1d5db] hover:text-white hover:bg-white/[0.05]">
                        <Users className="w-3.5 h-3.5 text-[#e50938]" /> Пользователи
                      </Link>
                    </>
                  )}
                  <button
                    onClick={() => { setMenuOpen(false); logout(); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#d1d5db] hover:text-rose-400 hover:bg-white/[0.05] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Выйти
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={openLoginModal}
              className="h-[34px] sm:h-[38px] px-4 sm:px-5 rounded-full bg-[#e50938] hover:bg-[#ff1a4a] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#e50938]/25 transition-all cursor-pointer"
            >
              Войти
            </button>
          )}
        </div>
      </div>

      {/* Mobile / tablet: all four series always visible, no truncated dropdown */}
      <nav className="xl:hidden border-t border-white/[0.05]">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-3 py-2">
          {seriesList.map((item) => {
            const isActive = currentSlug === item.slug;
            return (
              <a
                key={item.slug}
                href={pathForSeries(item.slug)}
                onClick={inPageClick(() => onSelectSeries(item.slug))}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-black'
                    : 'bg-[#14252d] text-[#9aabb3] border border-white/[0.07] hover:text-white'
                }`}
              >
                {item.short || item.title}
              </a>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
