import React from 'react';
import Link from 'next/link';
import { INFO_PAGES, SITE_NAME, UPDATED } from '@/lib/site';
import Logo from '@/components/Logo';

// Shared layout for static info pages (server component, no client JS)
export default function InfoPage({ title, lead, children, showUpdated = true }) {
  return (
    <div className="min-h-screen flex flex-col text-white">
      <header className="sticky top-0 z-50 w-full bg-[#0a0a0c]/90 backdrop-blur-[14px] border-b border-white/[0.07]">
        <div className="max-w-[1100px] h-[64px] mx-auto px-4 sm:px-7 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 select-none">
            <img src="/dexter-avatar.png" alt="" className="w-8 h-8 rounded-full object-cover border border-[#c8102e]/40" />
            <Logo className="h-[40px] sm:h-[46px]" />
          </Link>
          <Link href="/" className="h-[36px] px-4 rounded-full bg-[#151518] hover:bg-[#1f1f24] border border-white/[0.07] text-xs font-bold text-[#d1d5db] hover:text-white grid place-items-center transition-colors">
            ← На сайт
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[860px] mx-auto px-4 sm:px-7 py-10 sm:py-14">
        <h1 className="font-display text-[46px] sm:text-[64px] leading-[0.98]">{title}</h1>
        {lead && <p className="mt-3 text-[15px] text-[#c9c9d0] leading-relaxed">{lead}</p>}
        {showUpdated && <p className="mt-2 text-xs text-[#8a8a94]">Обновлено: {UPDATED}</p>}
        <div className="mt-8 space-y-6 text-[15px] text-[#c9c9d0] leading-relaxed [&_h2]:text-white [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_a]:text-[#ff4b72] [&_a:hover]:underline [&_b]:text-white">
          {children}
        </div>
      </main>

      <footer className="border-t border-white/[0.07] py-8 text-xs text-[#a3a3ad]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-7 flex flex-col sm:flex-row items-center justify-between gap-4">
          <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {INFO_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className="hover:text-white transition-colors">{p.title}</Link>
            ))}
          </nav>
          <p>© {new Date().getFullYear()} {SITE_NAME}</p>
        </div>
      </footer>
    </div>
  );
}
