'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Search, BookOpen, BarChart2, LogOut, Users, User, ChevronDown } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { pathForSeries, inPageClick } from '@/lib/seo';
import Logo from '@/components/Logo';
import { RELEASE_SCHEDULE } from '@/lib/voices';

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

  // Phones and tablets: keep the current series' tab in view in the scrolling row
  const tabsRef = useRef(null);
  useEffect(() => {
    const box = tabsRef.current;
    const el = box?.querySelector('[aria-current="page"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2 });
  }, [currentSlug]);

  const displayName = user ? (user.name || user.email?.split('@')[0] || 'Профиль') : '';

  return (
    <header className="sticky top-0 z-50 w-full bg-ink/90 backdrop-blur-[14px] border-b border-white/[0.07]">
      <div className="max-w-[1750px] h-[64px] sm:h-[70px] mx-auto px-[var(--page-edge)] flex items-center justify-between gap-3 sm:gap-6">

        {/* Logo + desktop nav */}
        <div className="flex items-center gap-4 sm:gap-10 min-w-0">
          <a
            href={pathForSeries('dexter')}
            onClick={inPageClick(() => onSelectSeries('dexter'))}
            className="flex items-center gap-2 sm:gap-2.5 select-none group cursor-pointer shrink-0"
            aria-label="DexterVerse без рекламы — на главную"
          >
            <div className="max-[359px]:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border border-blood/40 shadow-md shadow-blood/20 group-hover:border-blood transition-all shrink-0 bg-ink">
              <img src="/dexter-avatar-64.webp" alt="" width={36} height={36} className="w-full h-full object-cover" />
            </div>
            <Logo className="h-[34px] min-[400px]:h-[40px] sm:h-[50px]" />
            <span className="dx-slide-label hidden sm:inline-flex xl:max-2xl:hidden">без рекламы</span>
          </a>

          <nav aria-label="Сериалы" className="hidden xl:flex items-center gap-7">
            {seriesList.map((item) => {
              const isActive = currentSlug === item.slug;
              return (
                <a
                  key={item.slug}
                  href={pathForSeries(item.slug)}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={inPageClick(() => onSelectSeries(item.slug))}
                  className={`relative whitespace-nowrap text-[15px] font-[500] transition-colors cursor-pointer py-1 ${
                    isActive ? 'text-white' : 'text-muted hover:text-white'
                  }`}
                >
                  {item.short || item.title}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[23px] h-0.5 rounded-full bg-blood" aria-hidden="true" />
                  )}
                  {RELEASE_SCHEDULE[item.slug] && !isActive && (
                    <span className="absolute -top-1.5 -right-3 w-1.5 h-1.5 rounded-full bg-blood shadow-[0_0_8px_#c8102e]" title="Выходят новые серии" />
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById('episode-search');
              if (!input) return;
              input.scrollIntoView({ block: 'center', behavior: 'smooth' });
              input.focus({ preventScroll: true });
            }}
            className="w-10 h-10 rounded-full bg-surface hover:bg-surface-2 border border-white/[0.07] hover:border-white/25 grid place-items-center text-soft hover:text-white transition-colors cursor-pointer"
            title="Поиск серии ( / )"
            aria-label="Поиск серии"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            onClick={onOpenCode}
            className="flex items-center justify-center gap-1.5 h-10 min-w-10 px-2.5 sm:px-3.5 rounded-full text-[13px] font-bold bg-surface hover:bg-surface-2 text-soft hover:text-white border border-white/[0.07] hover:border-blood/40 transition-all cursor-pointer"
            title="Кодекс Гарри Моргана"
            aria-label="Кодекс Гарри"
            aria-haspopup="dialog"
          >
            <BookOpen className="w-4 h-4 text-blood-text" aria-hidden="true" />
            <span className="hidden md:inline">Кодекс Гарри</span>
          </button>

          {isAdmin && (
            <Link
              href="/admin/analytics"
              className="w-10 h-10 rounded-full bg-surface hover:bg-surface-2 border border-white/[0.07] grid place-items-center text-white transition-colors"
              title="Аналитика"
              aria-label="Аналитика"
            >
              <BarChart2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={`Аккаунт: ${displayName}`}
                className="flex items-center gap-1.5 h-10 pl-1 pr-2 sm:pr-3 rounded-full bg-surface hover:bg-surface-2 border border-white/[0.07] transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-blood text-white grid place-items-center text-xs font-bold uppercase">
                  {displayName[0]}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-white max-w-[110px] truncate">{displayName}</span>
                <ChevronDown className="w-3 h-3 text-muted" />
              </button>

              {menuOpen && (
                <div role="menu" className="absolute right-0 top-full mt-2 w-56 bg-surface border border-white/[0.09] rounded-2xl shadow-2xl p-2 z-50 animate-fade-in">
                  <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                    <div className="text-sm font-bold text-white truncate">{displayName}</div>
                    <div className="text-[11px] text-muted truncate">{user.email}</div>
                  </div>
                  <Link href="/profile" className="flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold text-soft hover:text-white hover:bg-white/[0.05]">
                    <User className="w-3.5 h-3.5 text-blood" /> Профиль и история
                  </Link>
                  {isAdmin && (
                    <>
                      <Link href="/admin/analytics" className="flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold text-soft hover:text-white hover:bg-white/[0.05]">
                        <BarChart2 className="w-3.5 h-3.5 text-blood" /> Аналитика
                      </Link>
                      <Link href="/admin" className="flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold text-soft hover:text-white hover:bg-white/[0.05]">
                        <Users className="w-3.5 h-3.5 text-blood" /> Пользователи
                      </Link>
                    </>
                  )}
                  <button
                    onClick={() => { setMenuOpen(false); logout(); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold text-soft hover:text-rose-400 hover:bg-white/[0.05] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Выйти
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={openLoginModal}
              className="h-10 px-4 sm:px-5 rounded-full bg-blood hover:bg-blood-bright text-white text-sm font-bold shadow-lg shadow-blood/25 transition-colors cursor-pointer"
            >
              Войти
            </button>
          )}
        </div>
      </div>

      {/* Mobile / tablet: all four series always visible, no truncated dropdown */}
      <nav aria-label="Сериалы" className="xl:hidden border-t border-white/[0.05]">
        <div ref={tabsRef} className="relative flex gap-1.5 overflow-x-auto no-scrollbar px-[var(--page-edge)] py-1.5">
          {seriesList.map((item) => {
            const isActive = currentSlug === item.slug;
            return (
              <a
                key={item.slug}
                href={pathForSeries(item.slug)}
                aria-current={isActive ? 'page' : undefined}
                onClick={inPageClick(() => onSelectSeries(item.slug))}
                className={`shrink-0 h-9 px-3.5 grid place-items-center rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-black'
                    : 'bg-surface text-muted border border-white/[0.07] hover:text-white'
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
