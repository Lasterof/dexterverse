'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, RotateCw, Users, Eye, Play, Target, UserPlus, Download, Search, Smartphone,
  Monitor, Tablet, Globe, Share2, Tv, Clock, Radio, Mic, Server, Lock, Pause
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

const RANGES = [
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: '7d', label: '7 дней' },
  { id: '30d', label: '30 дней' }
];

const COMPARE_LABEL = {
  today: 'ко вчера на это время',
  yesterday: 'к позавчера',
  '7d': 'к прошлым 7 дням',
  '30d': 'к прошлым 30 дням'
};

const SERIES_COLORS = {
  views: { stroke: '#e50938', fill: 'rgba(229,9,56,0.16)', label: 'Просмотры' },
  visitors: { stroke: '#38bdf8', fill: 'rgba(56,189,248,0.10)', label: 'Посетители' },
  plays: { stroke: '#10b981', fill: 'rgba(16,185,129,0.12)', label: 'Запуски' }
};

const nf = new Intl.NumberFormat('ru-RU');
const fmt = (n) => (n === null || n === undefined ? '—' : nf.format(n));

// Text badge instead of emoji flags: Windows renders flag emoji as plain letters
function CountryCode({ code }) {
  const c = !code || code === '??' ? '—' : code;
  return <span className="inline-grid place-items-center min-w-[22px] h-[16px] px-1 rounded bg-white/[0.08] text-[9px] font-bold tracking-wide text-[#d1d5db]">{c}</span>;
}

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'только что';
  if (s < 3600) return `${Math.round(s / 60)} мин назад`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
  return new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function delta(cur, prev) {
  if (!prev && !cur) return { text: '—', tone: 'flat' };
  if (!prev) return { text: 'новое', tone: 'up' };
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return { text: '0%', tone: 'flat' };
  return { text: `${pct > 0 ? '+' : ''}${pct}%`, tone: pct > 0 ? 'up' : 'down' };
}

// ---------------- small building blocks ----------------
function Card({ title, icon: Icon, children, className = '', right }) {
  return (
    <section className={`rounded-2xl bg-[#121218] border border-white/[0.07] p-4 sm:p-5 ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && <span className="w-7 h-7 rounded-lg bg-white/[0.06] grid place-items-center text-[#d1d5db] shrink-0"><Icon className="w-3.5 h-3.5" /></span>}
            <h3 className="text-sm font-semibold text-white truncate">{title}</h3>
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

function Sparkline({ data, color }) {
  const pts = data || [];
  const vals = pts.filter((v) => v !== null && v !== undefined);
  if (vals.length < 2) return <div className="h-8" />;
  const max = Math.max(...vals, 1);
  const n = pts.length;
  let d = '';
  pts.forEach((v, i) => {
    if (v === null || v === undefined) return;
    const x = (i / (n - 1)) * 100;
    const y = 30 - (v / max) * 26;
    d += `${d ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`;
  });
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="w-full h-8" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Kpi({ icon: Icon, label, value, suffix = '', cur, prev, spark, color, hint, compare }) {
  const d = delta(cur, prev);
  const tone = d.tone === 'up' ? 'text-emerald-400 bg-emerald-500/10' : d.tone === 'down' ? 'text-rose-400 bg-rose-500/10' : 'text-[#8a8d98] bg-white/[0.05]';
  return (
    <div className="rounded-2xl bg-[#121218] border border-white/[0.07] p-4 flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8a8d98] truncate">{label}</span>
        <Icon className="w-4 h-4 shrink-0" style={{ color }} />
      </div>
      <div className="flex items-end gap-2">
        <span className="text-[28px] leading-none font-[800] text-white tabular-nums">{value}{suffix}</span>
        <span className={`mb-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${tone}`} title={`Было: ${fmt(prev)}${suffix} — ${compare}`}>{d.text}</span>
      </div>
      <Sparkline data={spark} color={color} />
      <span className="text-[11px] text-[#5d606b] truncate">{hint}</span>
    </div>
  );
}

function BarList({ items, total, color = '#e50938', render, empty = 'Пока нет данных' }) {
  if (!items || !items.length) return <p className="text-xs text-[#5d606b] py-6 text-center">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  const sum = total ?? items.reduce((s, i) => s + i.value, 0);
  return (
    <ul className="space-y-1.5">
      {items.map((it, idx) => (
        <li key={`${it.name}-${idx}`} className="relative rounded-lg overflow-hidden">
          <div className="absolute inset-y-0 left-0 rounded-lg opacity-[0.16]" style={{ width: `${(it.value / max) * 100}%`, background: color }} />
          <div className="relative flex items-center justify-between gap-3 px-2.5 py-1.5 text-[13px]">
            <span className="text-[#e5e7eb] truncate min-w-0">{render ? render(it) : it.name}</span>
            <span className="shrink-0 tabular-nums text-white font-semibold">
              {fmt(it.value)}
              <span className="ml-1.5 text-[11px] font-medium text-[#5d606b]">{sum ? Math.round((it.value / sum) * 100) : 0}%</span>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------------- main chart (SVG, no external library) ----------------
function niceMax(v) {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function TrafficChart({ chart, visible }) {
  const wrapRef = useRef(null);
  const [hover, setHover] = useState(null);
  const n = chart?.labels?.length || 0;
  const keys = Object.keys(SERIES_COLORS).filter((k) => visible[k]);
  const allVals = keys.flatMap((k) => (chart?.[k] || []).filter((v) => v !== null));
  const max = niceMax(Math.max(1, ...allVals));
  const W = 1000, H = 260, padT = 10, padB = 4;
  const x = (i) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v) => padT + (1 - v / max) * (H - padT - padB);

  const pathFor = (arr, area) => {
    let d = '';
    let lastX = null;
    let firstX = null;
    (arr || []).forEach((v, i) => {
      if (v === null || v === undefined) return;
      d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      if (firstX === null) firstX = x(i);
      lastX = x(i);
    });
    if (!d) return '';
    return area ? `${d}L${lastX},${H}L${firstX},${H}Z` : d;
  };

  // Pointer math in the element's own box: immune to CSS zoom / scaling
  const onMove = (e) => {
    const el = wrapRef.current;
    if (!el || n === 0) return;
    const r = el.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const i = Math.max(0, Math.min(n - 1, Math.round((cx / r.width) * (n - 1))));
    setHover(i);
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const labelEvery = n > 12 ? Math.ceil(n / 8) : 1;
  const h = hover;

  return (
    <div className="flex gap-3">
      <div className="hidden sm:flex flex-col justify-between text-[10px] text-[#5d606b] tabular-nums py-1 h-[260px]">
        {[...ticks].reverse().map((t, i) => <span key={`${t}-${i}`}>{fmt(t)}</span>)}
      </div>
      <div className="flex-1 min-w-0">
        <div
          ref={wrapRef}
          data-chart="traffic"
          className="relative h-[220px] sm:h-[260px] cursor-crosshair select-none touch-pan-y"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onTouchStart={onMove}
          onTouchMove={onMove}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            {ticks.map((t, i) => (
              <line key={`${t}-${i}`} x1="0" x2={W} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.05)" vectorEffect="non-scaling-stroke" />
            ))}
            {keys.map((k) => (
              <path key={`a-${k}`} d={pathFor(chart[k], true)} fill={SERIES_COLORS[k].fill} />
            ))}
            {keys.map((k) => (
              <path key={`l-${k}`} d={pathFor(chart[k], false)} fill="none" stroke={SERIES_COLORS[k].stroke} strokeWidth="2.2"
                strokeDasharray={k === 'visitors' ? '5 4' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {h !== null && <line x1={x(h)} x2={x(h)} y1="0" y2={H} stroke="rgba(255,255,255,0.25)" vectorEffect="non-scaling-stroke" />}
          </svg>

          {/* points are HTML so they stay round regardless of the SVG stretch */}
          {keys.map((k) =>
            (chart[k] || []).map((v, i) =>
              v === null || v === undefined ? null : (
                <span
                  key={`${k}-${i}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
                  style={{
                    left: `${(x(i) / W) * 100}%`,
                    top: `${(y(v) / H) * 100}%`,
                    width: h === i ? 10 : (n > 31 ? 0 : 6),
                    height: h === i ? 10 : (n > 31 ? 0 : 6),
                    background: SERIES_COLORS[k].stroke,
                    boxShadow: h === i ? '0 0 0 3px rgba(9,9,13,0.9)' : undefined
                  }}
                />
              )
            )
          )}

          {h !== null && (
            <div
              data-tooltip-index={h}
              className="absolute top-2 z-10 pointer-events-none min-w-[170px] rounded-xl bg-[#1a1a24]/95 backdrop-blur border border-white/10 shadow-2xl px-3 py-2.5"
              style={{ left: `${(x(h) / W) * 100}%`, transform: `translateX(${h > n / 2 ? 'calc(-100% - 12px)' : '12px'})` }}
            >
              <div className="text-xs font-bold text-white mb-1.5">
                {chart.labels[h]}
                {h === chart.partialIndex && <span className="ml-1.5 text-[10px] font-semibold text-amber-400">идёт сейчас</span>}
              </div>
              {Object.keys(SERIES_COLORS).map((k) => (
                <div key={k} className="flex items-center justify-between gap-4 text-xs py-0.5">
                  <span className="flex items-center gap-1.5 text-[#b5b8c2]"><span className="w-2 h-2 rounded-full" style={{ background: SERIES_COLORS[k].stroke }} />{SERIES_COLORS[k].label}</span>
                  <span className="font-bold text-white tabular-nums">{fmt(chart[k][h])}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="relative h-5 mt-2 text-[10px] text-[#5d606b]">
          {chart.labels.map((l, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <span
                key={i}
                className={`absolute -translate-x-1/2 whitespace-nowrap tabular-nums ${i === chart.partialIndex ? 'text-white font-semibold' : ''} ${i === n - 1 && i % labelEvery !== 0 ? 'hidden sm:inline' : ''}`}
                style={{ left: `${(x(i) / W) * 100}%` }}
              >
                {l}
              </span>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
}

function kzHourNow() {
  return new Date(Date.now() + 5 * 3600 * 1000).getUTCHours();
}

function HourBars({ hours }) {
  const max = Math.max(...hours, 1);
  const nowH = kzHourNow();
  return (
    <div>
      <div className="flex items-end gap-[3px] h-28">
        {hours.map((v, i) => (
          <div key={i} className="flex-1 h-full flex items-end group relative">
            <div className={`w-full rounded-t-[3px] ${i === nowH ? 'bg-[#e50938]' : 'bg-white/[0.14] group-hover:bg-white/30'}`} style={{ height: `${Math.max(v ? 6 : 2, (v / max) * 100)}%` }} />
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 hidden group-hover:block text-[10px] bg-[#1a1a24] border border-white/10 rounded px-1.5 py-0.5 text-white whitespace-nowrap z-10">{String(i).padStart(2, '0')}:00 — {v}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-[#5d606b] mt-1.5 tabular-nums"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    </div>
  );
}

const DEVICE_ICON = { 'Телефон': Smartphone, 'Компьютер': Monitor, 'Планшет': Tablet };

// ---------------- page ----------------
export default function AdminAnalyticsPage() {
  const { isAdmin, loading: authLoading, openLoginModal, logout } = useAuth();
  const [range, setRange] = useState('today');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [authExpired, setAuthExpired] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [visible, setVisible] = useState({ views: true, visitors: true, plays: true });
  const [feedFilter, setFeedFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [feedLimit, setFeedLimit] = useState(30);
  const reqId = useRef(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dv_admin_range');
      if (saved && RANGES.some((r) => r.id === saved)) setRange(saved);
    } catch {}
  }, []);

  const load = useCallback(async (r, { silent } = {}) => {
    const id = ++reqId.current;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch(`/api/admin/stats?range=${r}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: 'no-store'
      });
      if (id !== reqId.current) return; // a newer request superseded this one
      if (res.status === 401 || res.status === 403) {
        setAuthExpired(true);
        setData(null);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Ошибка ${res.status}`);
      setAuthExpired(false);
      setData(json.dashboard);
    } catch (e) {
      if (id === reqId.current) setError(e.message || 'Не удалось загрузить статистику');
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAdmin) { setLoading(false); return; }
    load(range);
    try { localStorage.setItem('dv_admin_range', range); } catch {}
  }, [authLoading, isAdmin, range, load]);

  // live refresh: every 20s, only while the tab is visible
  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const tick = () => { if (document.visibilityState === 'visible') load(range, { silent: true }); };
    const t = setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [isAdmin, autoRefresh, range, load]);

  const feed = useMemo(() => {
    const list = data?.feed || [];
    const q = query.trim().toLowerCase();
    return list.filter((e) => {
      if (feedFilter === 'play' && e.type !== 'play') return false;
      if (feedFilter === 'view' && e.type !== 'view') return false;
      if (feedFilter === 'mobile' && e.device === 'Компьютер') return false;
      if (feedFilter === 'new' && !e.isNew) return false;
      if (!q) return true;
      return [e.ip, e.series, e.device, e.os, e.browser, e.country, e.source, e.voice, e.server, `${e.season}x${e.episode}`, `${e.season}×${e.episode}`]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });
  }, [data, feedFilter, query]);

  const exportCsv = () => {
    const rows = [['Время', 'Событие', 'Страница', 'Сезон', 'Серия', 'Устройство', 'ОС', 'Браузер', 'Страна', 'Источник', 'Сервер', 'Озвучка', 'IP']];
    for (const e of feed) {
      rows.push([new Date(e.at).toLocaleString('ru-RU'), e.type === 'play' ? 'Запуск' : 'Просмотр', e.series, e.season, e.episode, e.device, e.os, e.browser, e.country || '', e.source || '', e.server || '', e.voice || '', e.ip]);
    }
    const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `dexterverse-events-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ---------- gates ----------
  if (authLoading || (loading && !data && !authExpired && isAdmin)) {
    return (
      <div className="min-h-screen bg-[#09090d] p-6">
        <div className="max-w-7xl mx-auto space-y-4 animate-pulse">
          <div className="h-10 w-72 rounded-xl bg-white/[0.05]" />
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-36 rounded-2xl bg-white/[0.04]" />)}</div>
          <div className="h-80 rounded-2xl bg-white/[0.04]" />
        </div>
      </div>
    );
  }

  if (!isAdmin || authExpired) {
    return (
      <div className="min-h-screen bg-[#09090d] text-white grid place-items-center p-4">
        <div className="max-w-sm w-full rounded-3xl bg-[#121218] border border-white/[0.08] p-7 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#e50938]/15 text-[#ff4b72] grid place-items-center mx-auto mb-4"><Lock className="w-6 h-6" /></div>
          <h1 className="text-xl font-bold">{authExpired ? 'Сессия устарела' : 'Доступ ограничен'}</h1>
          <p className="text-sm text-[#8a8d98] mt-2">
            {authExpired ? 'Сервер не принял вход. Войдите заново — статистика никуда не делась.' : 'Аналитика доступна только администраторам.'}
          </p>
          <button
            onClick={async () => { if (authExpired) await logout(); openLoginModal(); }}
            className="mt-6 w-full h-11 rounded-xl bg-[#e50938] hover:bg-[#ff1a4a] font-bold text-sm cursor-pointer"
          >
            Войти как администратор
          </button>
          <Link href="/" className="mt-2 w-full h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] text-sm font-semibold grid place-items-center">На сайт</Link>
        </div>
      </div>
    );
  }

  const k = data?.kpis?.current || {};
  const p = data?.kpis?.previous || {};
  const chart = data?.chart;
  const compare = COMPARE_LABEL[range];
  const totalVisitors = k.visitors || 0;

  return (
    <div className="min-h-screen bg-[#09090d] text-white pb-16">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-[#09090d]/85 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] grid place-items-center shrink-0" title="На сайт"><ArrowLeft className="w-4 h-4" /></Link>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold truncate">Аналитика</h1>
              <p className="text-[11px] text-[#5d606b] truncate hidden sm:block">Казахстан (UTC+5) · боты и сканеры исключены</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold" title="Уникальные посетители за последние 5 минут">
              <span className="relative flex w-2 h-2"><span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" /><span className="relative w-2 h-2 rounded-full bg-emerald-400" /></span>
              {fmt(data?.online?.now || 0)} онлайн
            </span>
            <Link href="/admin" className="h-9 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /><span className="hidden sm:inline">Пользователи</span></Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121218] border border-white/[0.07]" role="tablist">
            {RANGES.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={range === r.id}
                onClick={() => setRange(r.id)}
                className={`px-3.5 h-8 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${range === r.id ? 'bg-white text-black' : 'text-[#8a8d98] hover:text-white'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#8a8d98]">
            <span className="sm:hidden flex items-center gap-1.5 text-emerald-400 font-semibold"><Radio className="w-3.5 h-3.5" />{fmt(data?.online?.now || 0)} онлайн</span>
            <span className="hidden sm:inline tabular-nums">обновлено {data ? new Date(data.generatedAt).toLocaleTimeString('ru-RU') : '—'}</span>
            <button
              onClick={() => setAutoRefresh((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${autoRefresh ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' : 'border-white/[0.08] text-[#8a8d98]'}`}
              title="Автообновление каждые 20 секунд"
            >
              {autoRefresh ? <Radio className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{autoRefresh ? 'Live' : 'Пауза'}</span>
            </button>
            <button onClick={() => load(range, { silent: true })} className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] grid place-items-center cursor-pointer" title="Обновить" aria-label="Обновить">
              <RotateCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && <div className="rounded-xl px-4 py-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">Не удалось обновить: {error}</div>}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi icon={Users} label="Посетители" value={fmt(k.visitors)} cur={k.visitors} prev={p.visitors} spark={chart?.visitors} color="#38bdf8" compare={compare} hint={`${String(k.pagesPerVisitor ?? 0).replace('.', ',')} стр. на посетителя`} />
          <Kpi icon={Eye} label="Просмотры" value={fmt(k.views)} cur={k.views} prev={p.views} spark={chart?.views} color="#e50938" compare={compare} hint="открытия страниц" />
          <Kpi icon={Play} label="Запуски серий" value={fmt(k.plays)} cur={k.plays} prev={p.plays} spark={chart?.plays} color="#10b981" compare={compare} hint={`${fmt(k.watchers)} зрителей нажали Play`} />
          <Kpi icon={Target} label="Конверсия в Play" value={String(k.conversion ?? 0).replace('.', ',')} suffix="%" cur={k.conversion} prev={p.conversion} color="#f5a623" compare={compare} hint="доля посетителей, начавших смотреть" />
          <div className="col-span-2 lg:col-span-1 grid"><Kpi icon={UserPlus} label="Новые" value={fmt(k.newVisitors)} cur={k.newVisitors} prev={p.newVisitors} color="#a78bfa" compare={compare} hint={`${fmt(k.returningVisitors)} вернулись снова`} /></div>
        </div>

        {/* Main chart */}
        <Card
          title={range === 'today' || range === 'yesterday' ? 'Трафик по часам' : 'Трафик по дням'}
          icon={Clock}
          right={
            <div className="flex items-center gap-1">
              {Object.entries(SERIES_COLORS).map(([key, c]) => (
                <button
                  key={key}
                  onClick={() => setVisible((v) => ({ ...v, [key]: !v[key] }))}
                  className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-semibold transition-opacity cursor-pointer ${visible[key] ? 'bg-white/[0.06] text-white' : 'text-[#5d606b] opacity-60'}`}
                  aria-pressed={visible[key]}
                  title={c.label}
                >
                  <span className="w-2 h-2 rounded-full" style={{ background: c.stroke }} />
                  <span className="hidden sm:inline">{c.label}</span>
                </button>
              ))}
            </div>
          }
        >
          {chart ? <TrafficChart chart={chart} visible={visible} /> : <div className="h-64" />}
          <p className="text-[11px] text-[#5d606b] mt-3">Сравнение {compare}. Наведите на график, чтобы увидеть точные значения.</p>
        </Card>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card title="Сериалы" icon={Tv}>
            <ul className="space-y-3">
              {(data?.series || []).map((s) => {
                const maxV = Math.max(1, ...(data?.series || []).map((x) => x.views));
                return (
                  <li key={s.slug}>
                    <div className="flex items-center justify-between text-[13px] mb-1 gap-2">
                      <span className="text-white font-medium truncate">{s.name}</span>
                      <span className="text-[#8a8d98] tabular-nums shrink-0"><b className="text-white">{fmt(s.views)}</b> просм. · <b className="text-emerald-400">{fmt(s.plays)}</b> запусков</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-[#e50938]" style={{ width: `${(s.views / maxV) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Топ серий по запускам" icon={Play}>
            <BarList
              items={(data?.topEpisodes || []).map((e) => ({ name: `${e.series} · ${e.season}×${String(e.episode).padStart(2, '0')}`, value: e.plays }))}
              color="#10b981"
              empty="Запусков за период нет"
            />
          </Card>

          <Card title="Источники трафика" icon={Share2}>
            <BarList items={data?.sources} total={totalVisitors} color="#38bdf8" />
            <p className="text-[10px] text-[#5d606b] mt-3">
              {data?.meta?.detailedSince
                ? `Источники, страны и уникальные посетители точно считаются с ${new Date(data.meta.detailedSince).toLocaleDateString('ru-RU')}.`
                : 'Источники и страны начнут собираться после выкладки этого обновления.'}
            </p>
          </Card>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card title="Устройства" icon={Smartphone}>
            <BarList
              items={data?.devices}
              total={totalVisitors}
              color="#a78bfa"
              render={(it) => {
                const I = DEVICE_ICON[it.name] || Monitor;
                return <span className="flex items-center gap-2"><I className="w-3.5 h-3.5 text-[#8a8d98]" />{it.name}</span>;
              }}
            />
          </Card>
          <Card title="Системы" icon={Monitor}>
            <BarList items={data?.os} total={totalVisitors} color="#a78bfa" />
          </Card>
          <Card title="Браузеры" icon={Globe}>
            <BarList items={data?.browsers} total={totalVisitors} color="#a78bfa" />
          </Card>
          <Card title="Страны" icon={Globe}>
            <BarList
              items={data?.countries}
              total={totalVisitors}
              color="#f5a623"
              render={(it) => <span className="flex items-center gap-2"><CountryCode code={it.code} />{it.name}</span>}
            />
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card title="Активность по часам" icon={Clock}>
            <HourBars hours={data?.hours || new Array(24).fill(0)} />
            <p className="text-[11px] text-[#5d606b] mt-2">Просмотры за период по часу суток; красным — текущий час.</p>
          </Card>
          <Card title="Плееры" icon={Server}>
            <BarList items={data?.servers} color="#10b981" empty="Запусков за период нет" />
          </Card>
          <Card title="Озвучки" icon={Mic}>
            <BarList items={data?.voices} color="#10b981" empty="Данных пока нет — озвучка учитывается с этого обновления" />
          </Card>
        </div>

        {/* Live feed */}
        <Card
          title="Лента событий"
          icon={Radio}
          right={
            <button onClick={exportCsv} className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold flex items-center gap-1.5 cursor-pointer" title="Скачать ленту в CSV (Excel)">
              <Download className="w-3.5 h-3.5" /><span className="hidden sm:inline">CSV</span>
            </button>
          }
        >
          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c0c11] border border-white/[0.06] overflow-x-auto no-scrollbar">
              {[['all', 'Все'], ['play', 'Запуски'], ['view', 'Просмотры'], ['mobile', 'С телефона'], ['new', 'Новые']].map(([id, label]) => (
                <button key={id} onClick={() => { setFeedFilter(id); setFeedLimit(30); }}
                  className={`px-3 h-7 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${feedFilter === id ? 'bg-white text-black' : 'text-[#8a8d98] hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            <label className="flex-1 flex items-center gap-2 h-9 px-3 rounded-xl bg-[#0c0c11] border border-white/[0.06] focus-within:border-white/20">
              <Search className="w-3.5 h-3.5 text-[#5d606b]" />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setFeedLimit(30); }} placeholder="IP, сериал, 3x7, страна, браузер, источник…"
                className="flex-1 bg-transparent text-sm text-white placeholder-[#5d606b] outline-none min-w-0" />
            </label>
          </div>

          {feed.length === 0 ? (
            <p className="text-xs text-[#5d606b] py-8 text-center">Нет событий по фильтру</p>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {feed.slice(0, feedLimit).map((e) => {
                const DevIcon = DEVICE_ICON[e.device] || Monitor;
                const showEp = e.isSeries && (e.type === 'play' || /[?&]e=/.test(e.url || ''));
                return (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${e.type === 'play' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/[0.05] text-[#8a8d98]'}`}>
                      {e.type === 'play' ? <Play className="w-3.5 h-3.5 fill-current" /> : <Eye className="w-3.5 h-3.5" />}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[13px] min-w-0">
                        <span className="font-semibold text-white truncate">
                          {e.series}{showEp ? ` · ${e.season}×${String(e.episode).padStart(2, '0')}` : ''}
                        </span>
                        {e.isNew && <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300">новый</span>}
                        {e.voice && <span className="shrink-0 hidden md:inline text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-[#b5b8c2]">{e.voice}</span>}
                      </div>
                      <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[11px] text-[#8a8d98] mt-0.5">
                        <span className="flex items-center gap-1"><DevIcon className="w-3 h-3" />{e.os} · {e.browser}</span>
                        {e.country && <span className="flex items-center gap-1"><CountryCode code={e.country} /></span>}
                        {e.source && <span className="text-sky-400">↗ {e.source}</span>}
                        <span className="font-mono text-[#5d606b]">{e.ip}</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#5d606b] shrink-0 tabular-nums" title={new Date(e.at).toLocaleString('ru-RU')}>{timeAgo(e.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {feed.length > feedLimit && (
            <button onClick={() => setFeedLimit((l) => l + 50)} className="mt-3 w-full h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-[#d1d5db] cursor-pointer">
              Показать ещё ({fmt(feed.length - feedLimit)})
            </button>
          )}
        </Card>

        {data?.meta && (
          <p className="text-[11px] text-[#5d606b] text-center">
            В базе {fmt(data.meta.storedEvents)} событий{data.meta.oldestEvent ? ` с ${new Date(data.meta.oldestEvent).toLocaleDateString('ru-RU')}` : ''}. Хранятся последние 40 000.
          </p>
        )}
      </main>
    </div>
  );
}
