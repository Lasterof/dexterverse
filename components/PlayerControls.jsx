'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Mic, ChevronDown, Check, Clock, Lock } from 'lucide-react';
import { img } from '@/lib/img';
import { ALL_VOICES, getAvailableVoices, isSeasonReleased, getEpisodeStatus } from '@/lib/voices';

export const DEXTER_VOICES = Object.values(ALL_VOICES);

const KIND_ORDER = ['Дубляж', 'Закадровый', 'ТВ-эфир', 'Оригинал'];

function useDismiss(open, setOpen, ref) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen, ref]);
}

function FieldLabel({ children }) {
  return <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5d606b] mb-1.5 px-0.5">{children}</div>;
}

const triggerBase =
  'w-full h-11 flex items-center gap-2.5 pl-3 pr-2.5 rounded-xl bg-[#0c0c11] border text-left transition-all cursor-pointer';

const panelBase =
  'absolute left-0 top-full mt-2 z-[70] w-[min(380px,calc(100vw-2rem))] rounded-2xl bg-[#14141c]/[0.98] backdrop-blur-xl border border-white/[0.09] shadow-[0_24px_60px_rgba(0,0,0,0.7)] animate-fade-in';

// ---------------- Season ----------------
function SeasonPicker({ totalSeasons, selectedSeason, onSelect, seriesSlug }) {
  const boxRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current;
    const el = box?.querySelector('[data-active="true"]');
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [selectedSeason]);

  return (
    <div className="min-w-0">
      <FieldLabel>Сезон</FieldLabel>
      <div ref={boxRef} className="h-11 flex items-center gap-1 p-1 rounded-xl bg-[#0c0c11] border border-white/[0.07] overflow-x-auto no-scrollbar">
        {Array.from({ length: totalSeasons }, (_, i) => i + 1).map((s) => {
          const active = s === selectedSeason;
          const isRes = seriesSlug === 'resurrection';
          const isLatest = isRes && s === 2;

          return (
            <button
              key={s}
              type="button"
              data-active={active}
              onClick={() => onSelect(s)}
              aria-pressed={active}
              title={isLatest ? `${s} сезон (Новый сезон)` : `${s} сезон`}
              className={`shrink-0 h-9 min-w-9 px-2.5 rounded-lg text-[13px] font-bold tabular-nums transition-all cursor-pointer flex items-center gap-1.5 ${
                active 
                  ? 'bg-white text-black shadow-sm' 
                  : 'text-[#8a8d98] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <span>{s}</span>
              {isLatest && !active && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#e50938]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Episode ----------------
function EpisodePicker({ episodes, totalEpisodes, selectedSeason, selectedEpisode, onSelect, seriesSlug }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listRef = useRef(null);
  useDismiss(open, setOpen, ref);

  const isReleased = isSeasonReleased(seriesSlug, selectedSeason);

  const list = Array.from({ length: totalEpisodes }, (_, i) => {
    const ep = episodes.find((e) => e.episode_number === i + 1) || episodes[i] || {};
    const status = getEpisodeStatus(seriesSlug, selectedSeason, i + 1);
    return { n: i + 1, name: ep.name, runtime: ep.runtime, still: ep.still_path, status };
  });
  const current = list.find((e) => e.n === selectedEpisode) || list[0];

  useEffect(() => {
    if (!open) return;
    const box = listRef.current;
    const el = box?.querySelector('[data-active="true"]');
    if (box && el) box.scrollTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
  }, [open]);

  if (!isReleased) {
    return (
      <div className="min-w-0">
        <FieldLabel>Серия</FieldLabel>
        <div className={`${triggerBase} border-white/[0.05] cursor-default text-[#6b6e7b] bg-[#0c0c11]/60`}>
          <Clock className="w-4 h-4 text-amber-500/80 shrink-0" />
          <span className="flex-1 min-w-0 text-[13px] font-medium truncate">Серии 1 сезона ещё не вышли</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 shrink-0">
            Ожидается
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-w-0" ref={ref}>
      <FieldLabel>Серия</FieldLabel>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${triggerBase} ${open ? 'border-white/30 bg-[#12121a]' : 'border-white/[0.07] hover:border-white/20'}`}
      >
        <span className="shrink-0 h-7 min-w-7 px-1.5 rounded-lg bg-white/[0.08] text-white text-xs font-bold grid place-items-center tabular-nums">
          {current?.n}
        </span>
        <span className="flex-1 min-w-0 text-[13px] font-semibold text-white truncate">
          {current?.name || `${selectedEpisode} серия`}
        </span>
        <span className="hidden sm:inline text-[11px] text-[#5d606b] tabular-nums shrink-0">
          {selectedEpisode}/{totalEpisodes}
        </span>
        <ChevronDown className={`w-4 h-4 text-[#8a8d98] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className={panelBase} role="listbox">
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-white/[0.06] mb-1">
            <span className="text-xs font-bold text-white">{selectedSeason} сезон</span>
            <span className="text-[11px] text-[#8a8d98]">{totalEpisodes} серий</span>
          </div>
          <div ref={listRef} className="relative max-h-[min(360px,55vh)] overflow-y-auto px-1.5 pb-1.5 no-scrollbar">
            {list.map((ep) => {
              const active = ep.n === selectedEpisode;
              const { status } = ep;
              const isAvailable = status.isReleased;

              return (
                <button
                  key={ep.n}
                  type="button"
                  role="option"
                  aria-selected={active}
                  aria-disabled={!isAvailable}
                  disabled={!isAvailable}
                  data-active={active}
                  onClick={() => {
                    if (!isAvailable) return;
                    onSelect(ep.n);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                    !isAvailable
                      ? 'cursor-not-allowed opacity-55 hover:bg-white/[0.02]'
                      : active
                        ? 'bg-[#e50938]/[0.14] cursor-pointer'
                        : 'hover:bg-white/[0.05] cursor-pointer'
                  }`}
                  title={!isAvailable ? (status.isNext ? `Следующая серия — премьера ${status.releaseDate}` : `Серия выйдет ${status.releaseDate}`) : undefined}
                >
                  <span className="relative shrink-0 w-[72px] aspect-video rounded-lg overflow-hidden bg-[#1a1a24]">
                    {ep.still ? (
                      <img
                        src={img(ep.still, 160)}
                        alt=""
                        loading="lazy"
                        className={`w-full h-full object-cover ${!isAvailable ? 'grayscale-[35%] brightness-75' : ''}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/20">
                        <Lock className="w-4 h-4" />
                      </div>
                    )}
                    <span className={`absolute bottom-1 left-1 px-1 rounded text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#e50938] text-white'
                        : !isAvailable
                          ? 'bg-black/85 text-[#9ca3af]'
                          : 'bg-black/70 text-white'
                    }`}>
                      {ep.n}
                    </span>
                    {!isAvailable && (
                      <span className={`absolute top-1 right-1 p-0.5 rounded ${status.isNext ? 'bg-amber-500/90 text-black' : 'bg-black/80 text-[#9ca3af]'}`}>
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block text-[13px] font-semibold truncate ${
                      active ? 'text-white' : !isAvailable ? 'text-[#9ca3af]' : 'text-[#d1d5db]'
                    }`}>
                      {ep.name || `${ep.n} серия`}
                    </span>
                    <span className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                      {active ? (
                        <span className="text-[#ff4b72] font-semibold">Сейчас</span>
                      ) : status.isNext ? (
                        <span className="text-amber-400 font-semibold flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-400" /> Следующая • {status.releaseDate}
                        </span>
                      ) : !isAvailable ? (
                        <span className="text-[#71717a] flex items-center gap-1">
                          Выйдет {status.releaseDate}
                        </span>
                      ) : (
                        <span className="text-[#8a8d98]">Серия {ep.n}</span>
                      )}
                      {isAvailable && ep.runtime ? (
                        <>
                          <span className="text-white/20">•</span>
                          <span className="text-[#8a8d98] flex items-center gap-1">
                            <Clock className="w-3 h-3" />{ep.runtime} мин
                          </span>
                        </>
                      ) : null}
                    </span>
                  </span>
                  {active && <Check className="w-4 h-4 text-[#ff4b72] shrink-0 mr-1" />}
                  {!isAvailable && status.isNext && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0 mr-1">
                      {status.releaseDate}
                    </span>
                  )}
                  {!isAvailable && !status.isNext && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.05] text-[#71717a] shrink-0 mr-1">
                      Не вышла
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Voice ----------------
function VoicePicker({ seriesSlug, selectedSeason, selectedVoice, onSelect, disabled, uploadedVoices }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismiss(open, setOpen, ref);

  const isReleased = isSeasonReleased(seriesSlug, selectedSeason);
  const availableVoices = getAvailableVoices(seriesSlug, selectedSeason, uploadedVoices);

  if (disabled) {
    return (
      <div className="min-w-0">
        <FieldLabel>Озвучка</FieldLabel>
        <div className={`${triggerBase} border-white/[0.05] cursor-default text-[#5d606b]`} title="На этом сервере озвучка выбирается внутри плеера">
          <Lock className="w-4 h-4 shrink-0" />
          <span className="text-[13px] font-medium truncate">Выбирается внутри плеера</span>
        </div>
      </div>
    );
  }

  // If season is not released or has no voices uploaded yet
  if (!isReleased || availableVoices.length === 0) {
    return (
      <div className="min-w-0">
        <FieldLabel>Озвучка</FieldLabel>
        <div 
          className={`${triggerBase} border-white/[0.06] cursor-default bg-[#0c0c11]/60 text-[#8a8d98]`}
          title="Серии этого сезона ещё не загружены, озвучки будут доступны после премьеры"
        >
          <span className="shrink-0 w-7 h-7 rounded-lg bg-amber-500/10 text-amber-400 grid place-items-center">
            <Clock className="w-3.5 h-3.5" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-semibold text-white/90 truncate">Серии ещё не вышли</span>
            <span className="block text-[11px] text-[#8a8d98] truncate">Озвучки появятся скоро</span>
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 shrink-0">
            Скоро
          </span>
        </div>
      </div>
    );
  }

  const current = availableVoices.find((v) => v.id === selectedVoice) || availableVoices[0];

  const groups = KIND_ORDER
    .map((kind) => ({ kind, items: availableVoices.filter((v) => v.kind === kind) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="relative min-w-0" ref={ref}>
      <FieldLabel>Озвучка</FieldLabel>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${triggerBase} ${open ? 'border-white/30 bg-[#12121a]' : 'border-white/[0.07] hover:border-white/20'}`}
      >
        <span className="shrink-0 w-7 h-7 rounded-lg bg-[#e50938]/15 text-[#ff4b72] grid place-items-center">
          <Mic className="w-3.5 h-3.5" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-semibold text-white truncate leading-tight">{current.name}</span>
          <span className="block text-[11px] text-[#8a8d98] truncate leading-tight">{current.kind}</span>
        </span>
        <span className="hidden sm:inline lg:hidden xl:inline text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/[0.08] text-[#d1d5db] shrink-0">{current.badge}</span>
        <ChevronDown className={`w-4 h-4 text-[#8a8d98] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className={`${panelBase} sm:left-auto sm:right-0 p-1.5`} role="listbox">
          {groups.map((g) => (
            <div key={g.kind} className="mb-1 last:mb-0">
              <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5d606b]">{g.kind}</div>
              {g.items.map((v) => {
                const active = v.id === current.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { onSelect(v.id); setOpen(false); }}
                    className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#e50938]/[0.14]' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className={`shrink-0 w-4 h-4 rounded-full border-2 grid place-items-center ${active ? 'border-[#e50938]' : 'border-white/20'}`}>
                      {active && <span className="w-2 h-2 rounded-full bg-[#e50938]" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block text-[13px] font-semibold truncate ${active ? 'text-white' : 'text-[#d1d5db]'}`}>{v.name}</span>
                      <span className="block text-[11px] text-[#8a8d98] truncate">{v.note}</span>
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${active ? 'bg-[#e50938] text-white' : 'bg-white/[0.06] text-[#8a8d98]'}`}>
                      {v.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Toolbar ----------------
export default function PlayerControls({
  seriesSlug = 'dexter',
  totalSeasons,
  selectedSeason,
  onSeasonSelect,
  episodes,
  totalEpisodes,
  selectedEpisode,
  onEpisodeSelect,
  selectedVoice,
  onVoiceSelect,
  voiceDisabled,
  uploadedVoices
}) {
  const hasSeasons = totalSeasons > 1;
  return (
    <div className={`grid gap-3 grid-cols-1 sm:grid-cols-2 ${hasSeasons ? 'lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]' : 'lg:grid-cols-2'}`}>
      {hasSeasons && (
        <div className="sm:col-span-2 lg:col-span-1">
          <SeasonPicker 
            totalSeasons={totalSeasons} 
            selectedSeason={selectedSeason} 
            onSelect={onSeasonSelect}
            seriesSlug={seriesSlug}
          />
        </div>
      )}
      <EpisodePicker
        episodes={episodes}
        totalEpisodes={totalEpisodes}
        selectedSeason={selectedSeason}
        selectedEpisode={selectedEpisode}
        onSelect={onEpisodeSelect}
        seriesSlug={seriesSlug}
      />
      <VoicePicker 
        seriesSlug={seriesSlug}
        selectedSeason={selectedSeason}
        selectedVoice={selectedVoice} 
        onSelect={onVoiceSelect} 
        disabled={voiceDisabled}
        uploadedVoices={uploadedVoices}
      />
    </div>
  );
}
