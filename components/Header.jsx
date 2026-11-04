'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Play, 
  Film, 
  BookOpen, 
  Music, 
  MessageSquare, 
  ShieldCheck, 
  Sparkles,
  ChevronDown,
  Tv,
  User,
  BarChart2,
  LogOut
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

export default function Header({ 
  currentSlug, 
  onSelectSeries, 
  onOpenCode, 
  onOpenSoundtracks,
  seriesList = [] 
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { user, isAdmin, openLoginModal, logout } = useAuth();
  const currentItem = seriesList.find(s => s.slug === currentSlug) || seriesList[0] || { title: 'Декстер (Оригинал)' };
  const currentTitle = currentItem.title;

  return (
    <header className="sticky top-0 z-50 bg-[#07070a]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-2xl">
      <div className="dexter-container flex items-center justify-between h-16 sm:h-20">
        
        {/* Brand / Logo */}
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onSelectSeries('dexter')}
            className="flex items-center gap-2.5 text-left group transition-transform active:scale-95"
          >
            {/* Blood Droplet Icon */}
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#e50938] via-[#a80024] to-[#40000d] flex items-center justify-center shadow-lg shadow-[#e50938]/30 border border-[#e50938]/50 group-hover:scale-105 transition-transform">
              <span className="text-white font-black text-lg sm:text-xl dexter-font">D</span>
              <div className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-[#e50938] animate-ping opacity-75" />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl sm:text-2xl font-[900] tracking-wider text-white dexter-font group-hover:text-[#ff2a55] transition-colors">
                  DEXTER
                </span>
                <span className="text-xs sm:text-sm font-black text-[#e50938] tracking-widest px-1.5 py-0.5 rounded bg-[#e50938]/15 border border-[#e50938]/30">
                  FAN
                </span>
              </div>
              <p className="text-[11px] font-semibold tracking-wide flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-[#e50938] animate-pulse" />
                <span className="text-[#8a8d98]">Открыто:</span>
                <span className="text-white font-bold">{currentTitle}</span>
              </p>
            </div>
          </button>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-2">
          {seriesList.map((item) => {
            const isActive = currentSlug === item.slug;
            return (
              <button
                key={item.slug}
                onClick={() => onSelectSeries(item.slug)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? 'bg-[#e50938] text-white shadow-lg shadow-[#e50938]/30 scale-[1.02]'
                    : 'text-[#9aa0a6] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>{item.title}</span>
                {item.badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-black tracking-tight ${
                    isActive ? 'bg-black/30 text-white' : 'bg-white/10 text-[#d1d5db]'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Action Buttons: Harry's Code, Soundtracks, Player Status */}
        <div className="flex items-center gap-2 sm:gap-3">
          
          {/* Mobile Series Dropdown */}
          <div className="relative lg:hidden">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.07] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Tv className="w-3.5 h-3.5 text-[#e50938]" />
              <span className="truncate max-w-[130px]">{currentTitle}</span>
              <ChevronDown className="w-3 h-3 text-[#8a8d98]" />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#0f0f15] border border-white/10 shadow-2xl p-2 z-50">
                {seriesList.map((item) => (
                  <button
                    key={item.slug}
                    onClick={() => {
                      onSelectSeries(item.slug);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between mb-1 ${
                      currentSlug === item.slug
                        ? 'bg-[#e50938] text-white'
                        : 'text-[#9aa0a6] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{item.title}</span>
                    <span className="text-[10px] opacity-75">{item.period}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Harry's Code Button */}
          <button
            onClick={onOpenCode}
            className="px-3 py-2 rounded-xl bg-[#1a1416] hover:bg-[#251b1f] border border-[#e50938]/30 hover:border-[#e50938]/60 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm hover:scale-[1.02] cursor-pointer"
            title="Открыть Кодекс Гарри Моргана"
          >
            <BookOpen className="w-4 h-4 text-[#e50938]" />
            <span className="hidden sm:inline">Кодекс Гарри</span>
          </button>

          {/* Soundtracks Button */}
          <button
            onClick={onOpenSoundtracks}
            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all hover:scale-[1.02] cursor-pointer"
            title="Саундтреки Декстера (Daniel Licht)"
          >
            <Music className="w-4 h-4 text-[#f5a623]" />
            <span className="hidden md:inline">Музыка</span>
          </button>

          {/* Admin Live Analytics Button (only if isAdmin) */}
          {isAdmin && (
            <Link
              href="/admin/analytics"
              className="px-3 py-2 rounded-xl bg-[#e50938]/15 hover:bg-[#e50938]/25 border border-[#e50938]/40 text-[#ff4b72] text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm hover:scale-[1.02]"
              title="Панель аналитики и посетителей"
            >
              <BarChart2 className="w-4 h-4 text-[#ff2a55]" />
              <span className="hidden sm:inline">Аналитика</span>
            </Link>
          )}

          {/* User Account / Login Button */}
          {user ? (
            <div className="flex items-center gap-1.5 bg-white/[0.05] border border-white/10 rounded-xl px-2.5 py-1.5">
              <div className="w-6 h-6 rounded-lg bg-[#e50938]/20 text-[#ff4b72] flex items-center justify-center font-bold text-xs uppercase">
                {user.name ? user.name[0] : (user.email ? user.email[0] : 'U')}
              </div>
              <span className="text-xs font-bold text-white max-w-[90px] truncate hidden sm:inline">
                {user.name || user.email.split('@')[0]}
              </span>
              <button
                onClick={logout}
                title="Выйти из аккаунта"
                className="p-1 text-gray-400 hover:text-red-400 transition-colors ml-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={openLoginModal}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all hover:scale-[1.02] cursor-pointer"
              title="Войти в аккаунт"
            >
              <User className="w-4 h-4 text-gray-300" />
              <span>Войти</span>
            </button>
          )}

          {/* Ad-Free Player Badge */}
          <div className="hidden sm:flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1.5 rounded-xl text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Без рекламы</span>
          </div>

        </div>

      </div>
    </header>
  );
}
