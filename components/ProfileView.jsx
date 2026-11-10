'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { getAllProgress, formatTime } from '@/lib/watchHistory';
import { getEpisodeStatus } from '@/lib/voices';
import { episodePath, findEpisode } from '@/lib/seo';
import dexterData from '@/data/dexterSeries.json';

function releasedCount(slug) {
  return Object.entries(dexterData[slug].seasons || {}).reduce(
    (sum, [season, eps]) => sum + (eps || []).filter((e) => getEpisodeStatus(slug, Number(season), e.episode_number).isReleased).length,
    0
  );
}

export default function ProfileView() {
  const { user, loading, openLoginModal } = useAuth();
  const [progress, setProgress] = useState({});

  useEffect(() => {
    setProgress(getAllProgress());
    const interval = setInterval(() => setProgress(getAllProgress()), 4000);
    return () => clearInterval(interval);
  }, []);

  const records = Object.values(progress).filter((r) => dexterData[r.seriesSlug]);
  const inProgress = records.filter((r) => !r.isCompleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 12);

  return (
    <>
      <div className="kn-surface rounded-2xl p-4 sm:p-5">
        {user ? (
          <>
            <div className="font-bold text-white">{user.name || user.email}</div>
            <div className="text-xs text-[#a3a3ad]">{user.email}</div>
            <p className="mt-2 text-sm">История сохраняется в аккаунте и доступна на всех ваших устройствах.</p>
          </>
        ) : (
          <>
            <p className="text-sm">
              {loading ? 'Проверяем вход…' : 'Вы не вошли. Сейчас история хранится только в этом браузере. Войдите, чтобы она была на всех устройствах.'}
            </p>
            {!loading && (
              <button onClick={openLoginModal} className="mt-3 h-10 px-5 rounded-xl bg-[#c8102e] hover:bg-[#e3173a] text-white text-sm font-bold cursor-pointer">
                Войти
              </button>
            )}
          </>
        )}
      </div>

      <div>
        <h2>Продолжить просмотр</h2>
        {inProgress.length === 0 ? (
          <p>Здесь появятся начатые серии. <Link href="/">Выбрать, что смотреть</Link></p>
        ) : (
          <div className="space-y-2">
            {inProgress.map((r) => {
              const name = findEpisode(r.seriesSlug, r.season, r.episode)?.name;
              return (
                <Link key={`${r.seriesSlug}_${r.season}_${r.episode}`} href={episodePath(r.seriesSlug, r.season, r.episode)} className="block p-3 rounded-xl bg-[#151518] border border-white/[0.07] hover:border-white/25 hover:no-underline">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-semibold text-white">
                      {dexterData[r.seriesSlug].name} · {r.season}×{String(r.episode).padStart(2, '0')}{name ? ` · ${name}` : ''}
                    </span>
                    <span className="shrink-0 text-xs text-[#a3a3ad] tabular-nums">{formatTime(r.currentTime)}</span>
                  </div>
                  <div className="mt-2 h-1 rounded bg-white/15">
                    <div className="h-full rounded bg-[#c8102e]" style={{ width: `${r.percent || 0}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2>Просмотрено</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Object.keys(dexterData).map((slug) => (
            <div key={slug} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#151518] border border-white/[0.07]">
              <span className="min-w-0 truncate text-sm font-semibold text-white">{dexterData[slug].name}</span>
              <span className="shrink-0 text-xs text-[#a3a3ad] tabular-nums">
                {records.filter((r) => r.seriesSlug === slug && r.isCompleted).length} из {releasedCount(slug)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
