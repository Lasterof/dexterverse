'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, X } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { formatTime, setEpisodeWatched } from '@/lib/watchHistory';
import { toggleFavorite } from '@/lib/favorites';
import { parseEpisodeFavKey } from '@/lib/favoritesRules';
import { useProgressMap, useFavoriteEpisodes, useBookmarkedSeries } from '@/lib/useStored';
import { getEpisodeStatus } from '@/lib/voices';
import { episodePath, findEpisode, pathForSeries } from '@/lib/seo';
import dexterData from '@/data/dexterSeries.json';

function releasedCount(slug) {
  return Object.entries(dexterData[slug].seasons || {}).reduce(
    (sum, [season, eps]) => sum + (eps || []).filter((e) => getEpisodeStatus(slug, Number(season), e.episode_number).isReleased).length,
    0
  );
}

const row = 'flex items-center gap-2 p-3 rounded-xl bg-surface border border-white/[0.07]';
const rowLink = 'min-w-0 flex-1 text-white hover:text-blood-text hover:no-underline';
const iconBtn = 'shrink-0 w-10 h-10 grid place-items-center rounded-full text-muted hover:text-white hover:bg-white/[0.08] cursor-pointer transition-colors';

export default function ProfileView() {
  const { user, loading, openLoginModal } = useAuth();
  const progress = useProgressMap();
  const favorites = useFavoriteEpisodes();
  const bookmarks = useBookmarkedSeries();

  const records = Object.values(progress).filter((r) => dexterData[r.seriesSlug]);
  const inProgress = records
    .filter((r) => !r.isCompleted && r.percent > 0)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 12);
  const favoriteEpisodes = favorites.map(parseEpisodeFavKey).filter((f) => f && dexterData[f.slug]);
  const epTitle = (slug, s, e) => {
    const name = findEpisode(slug, s, e)?.name;
    return `${dexterData[slug].name} · ${s}×${String(e).padStart(2, '0')}${name ? ` · ${name}` : ''}`;
  };

  return (
    <>
      <div className="kn-surface rounded-2xl p-4 sm:p-5">
        {user ? (
          <>
            <div className="font-bold text-white">{user.name || user.email}</div>
            <div className="text-[13px] text-muted">{user.email}</div>
            <p className="mt-2 text-sm">История просмотра и избранное сохраняются в аккаунте и доступны на всех ваших устройствах.</p>
          </>
        ) : (
          <>
            <p className="text-sm" aria-live="polite">
              {loading ? 'Проверяем вход…' : 'Вы не вошли. Сейчас история и избранное хранятся только в этом браузере. Войдите, чтобы они были на всех устройствах.'}
            </p>
            {!loading && (
              <button type="button" onClick={openLoginModal} className="dx-cta mt-3 h-11 px-5 rounded-xl text-sm font-bold cursor-pointer">
                Войти
              </button>
            )}
          </>
        )}
      </div>

      <section aria-labelledby="profile-continue">
        <h2 id="profile-continue">Продолжить просмотр</h2>
        {inProgress.length === 0 ? (
          <p>Здесь появятся начатые серии. <Link href="/">Выбрать, что смотреть</Link></p>
        ) : (
          <ul className="!list-none !pl-0 !space-y-2">
            {inProgress.map((r) => (
              <li key={`${r.seriesSlug}_${r.season}_${r.episode}`} className={row}>
                <Link href={episodePath(r.seriesSlug, r.season, r.episode)} className={rowLink}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-semibold">{epTitle(r.seriesSlug, r.season, r.episode)}</span>
                    <span className="shrink-0 text-[13px] text-muted tabular-nums">{formatTime(r.currentTime)}</span>
                  </span>
                  <span className="block mt-2 h-1 rounded bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.percent || 0} aria-label={`Просмотрено ${r.percent || 0}%`}>
                    <span className="block h-full rounded bg-blood" style={{ width: `${r.percent || 0}%` }} />
                  </span>
                </Link>
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => setEpisodeWatched(r.seriesSlug, r.season, r.episode, false)}
                  aria-label={`Убрать из списка: ${epTitle(r.seriesSlug, r.season, r.episode)}`}
                  title="Убрать из списка"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="profile-favorites">
        <h2 id="profile-favorites">Избранные серии</h2>
        {favoriteEpisodes.length === 0 ? (
          <p>Нажмите на сердце на карточке серии, и она появится здесь.</p>
        ) : (
          <ul className="!list-none !pl-0 !space-y-2">
            {favoriteEpisodes.map((f) => (
              <li key={`${f.slug}_${f.season}_${f.episode}`} className={row}>
                <Heart className="shrink-0 w-4 h-4 text-blood-text fill-current" aria-hidden="true" />
                <Link href={episodePath(f.slug, f.season, f.episode)} className={`${rowLink} truncate text-sm font-semibold`}>
                  {epTitle(f.slug, f.season, f.episode)}
                </Link>
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => toggleFavorite(f.slug, f.season, f.episode)}
                  aria-label={`Убрать из избранного: ${epTitle(f.slug, f.season, f.episode)}`}
                  title="Убрать из избранного"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {bookmarks.length > 0 && (
        <section aria-labelledby="profile-bookmarks">
          <h2 id="profile-bookmarks">Сериалы в закладках</h2>
          <ul>
            {bookmarks.filter((slug) => dexterData[slug]).map((slug) => (
              <li key={slug}><Link href={pathForSeries(slug)}>{dexterData[slug].name}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="profile-watched">
        <h2 id="profile-watched">Просмотрено</h2>
        <ul className="!list-none !pl-0 !space-y-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Object.keys(dexterData).map((slug) => {
            const done = records.filter((r) => r.seriesSlug === slug && r.isCompleted).length;
            const total = releasedCount(slug);
            return (
              <li key={slug} className="p-3 rounded-xl bg-surface border border-white/[0.07]">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-semibold text-white">{dexterData[slug].name}</span>
                  <span className="shrink-0 text-[13px] text-muted tabular-nums">{done} из {total}</span>
                </div>
                <div className="mt-2 h-1 rounded bg-white/15" aria-hidden="true">
                  <div className="h-full rounded bg-emerald-400" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
