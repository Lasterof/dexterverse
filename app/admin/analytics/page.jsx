'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { 
  BarChart2, 
  Users, 
  Eye, 
  Play,
  RotateCw, 
  ArrowLeft, 
  ExternalLink, 
  ShieldCheck, 
  TrendingUp, 
  Calendar, 
  Search,
  Activity,
  Layers,
  Sparkles,
  Smartphone,
  Monitor,
  Clock,
  Film,
  Tv,
  CheckCircle2,
  XCircle,
  Filter
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

function formatNumber(num) {
  if (num === null || num === undefined) return '0';
  return Number(num).toLocaleString('ru-RU');
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 45) return 'только что';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} мин. назад`;
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateStr;
  }
}

export default function AdminAnalyticsPage() {
  const { user, isAdmin, loading: authLoading, openLoginModal, logout } = useAuth();
  const [authExpired, setAuthExpired] = useState(false);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'play' | 'view_only' | 'mobile'
  const [lastUpdated, setLastUpdated] = useState('');
  const [chartJsReady, setChartJsReady] = useState(false);

  const canvasRef = useRef(null);
  const chartInstance = useRef(null);

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch('/api/admin/stats', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      if (res.status === 401 || res.status === 403) {
        setAuthExpired(true);
        setStats(null);
        return;
      }
      setAuthExpired(false);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Ошибка загрузки статистики');
      } else {
        const data = await res.json();
        setStats(data.stats || null);
      }
      setLastUpdated(new Date().toLocaleTimeString('ru-RU'));
    } catch (err) {
      setError(err.message || 'Не удалось получить статистику');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (isAdmin) {
        fetchStats();
      } else {
        setLoading(false);
      }
    }
  }, [authLoading, isAdmin]);

  // Auto-refresh every 20 seconds
  useEffect(() => {
    if (!isAdmin) return;
    const interval = setInterval(() => {
      fetchStats();
    }, 20000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  // Render Chart.js
  useEffect(() => {
    if (!chartJsReady || !stats || !stats.chart || !canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    if (chartInstance.current) {
      chartInstance.current.destroy();
      chartInstance.current = null;
    }

    try {
      chartInstance.current = new window.Chart(ctx, {
        type: 'line',
        data: {
          labels: stats.chart.labels || [],
          datasets: [
            {
              label: 'Просмотры страниц',
              data: stats.chart.views || [],
              borderColor: '#e50938',
              backgroundColor: 'rgba(229, 9, 56, 0.12)',
              borderWidth: 2.5,
              fill: true,
              tension: 0.35,
              pointBackgroundColor: '#e50938',
              pointRadius: 4
            },
            {
              label: '▶️ Запуски видео (Play)',
              data: stats.chart.plays || [],
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.08)',
              borderWidth: 2.5,
              fill: true,
              tension: 0.35,
              pointBackgroundColor: '#10b981',
              pointRadius: 4
            },
            {
              label: 'Уникальные зрители',
              data: stats.chart.uniques || [],
              borderColor: '#38bdf8',
              backgroundColor: 'transparent',
              borderWidth: 2,
              borderDash: [5, 4],
              tension: 0.35,
              pointBackgroundColor: '#38bdf8',
              pointRadius: 3.5
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false
          },
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: {
                color: '#9ca3af',
                font: { size: 12 },
                usePointStyle: true
              }
            },
            tooltip: {
              backgroundColor: '#181418',
              titleColor: '#ffffff',
              bodyColor: '#e5e7eb',
              borderColor: 'rgba(229, 9, 56, 0.2)',
              borderWidth: 1,
              padding: 10
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#8a8d98', font: { size: 11 } }
            },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#8a8d98', font: { size: 11 }, precision: 0 }
            }
          }
        }
      });
    } catch (err) {
      console.error('Failed to initialize Chart.js:', err);
    }

    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
        chartInstance.current = null;
      }
    };
  }, [chartJsReady, stats]);

  const filteredEvents = useMemo(() => {
    const list = stats?.recentEvents || [];
    return list.filter(e => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (e.title || '').toLowerCase().includes(q);
        const matchUrl = (e.url || '').toLowerCase().includes(q);
        const matchIp = (e.ip || '').toLowerCase().includes(q);
        if (!matchTitle && !matchUrl && !matchIp) return false;
      }

      if (activeTab === 'play') return e.statusType === 'play';
      if (activeTab === 'view_only') return e.statusType === 'view_only';
      if (activeTab === 'mobile') return Boolean(e.isMobile);

      return true;
    });
  }, [stats, searchQuery, activeTab]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#09090d] text-white flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#e50938]/30 border-t-[#e50938] rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#09090d] text-white flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#101018] border border-white/10 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#e50938]/10 border border-[#e50938]/30 flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-8 h-8 text-[#e50938]" />
          </div>
          <h1 className="text-2xl font-black mb-2">Доступ ограничен</h1>
          <p className="text-sm text-gray-400 mb-6">
            Панель статистики и аналитики доступна только администраторам сайта.
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={openLoginModal}
              className="w-full py-3 rounded-xl bg-[#e50938] hover:bg-[#ff1a47] font-bold text-sm shadow-lg shadow-[#e50938]/30 transition-all"
            >
              Войти как администратор
            </button>
            <Link
              href="/"
              className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 font-bold text-sm text-gray-300 transition-colors"
            >
              Вернуться на главную
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Script 
        src="https://cdn.jsdelivr.net/npm/chart.js" 
        strategy="afterInteractive"
        onLoad={() => setChartJsReady(true)}
      />

      <div className="min-h-screen bg-[#09090d] text-white pb-20">
        {/* Top Control Bar */}
        <header className="sticky top-0 z-40 bg-[#09090d]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-2xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#e50938] to-[#600015] flex items-center justify-center shadow-lg shadow-[#e50938]/30 border border-[#e50938]/50">
                <BarChart2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-xl font-black tracking-wide text-white">
                    Статистика и аналитика сайта
                  </h1>
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE РЕАЛЬНЫЕ ДАННЫЕ
                  </span>
                </div>
                <p className="text-[11px] text-[#8a8d98] hidden sm:block">
                  Реальные действия посетителей: кто зашёл, с какого устройства и запустил ли сериал
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 flex items-center gap-1.5 transition-all"
              >
                <Users className="w-4 h-4 text-[#e50938]" />
                <span className="hidden md:inline">Пользователи</span>
              </Link>

              <button
                onClick={fetchStats}
                disabled={loading}
                className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Обновить</span>
              </button>

              <Link
                href="/"
                className="px-3.5 py-2 rounded-xl bg-[#e50938] hover:bg-[#ff1a47] text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-[#e50938]/20 transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>В Dexterverse</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
          {authExpired && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-4 bg-amber-500/10 border border-amber-500/30">
              <div>
                <div className="text-sm font-bold text-amber-300">Сессия устарела — войдите заново</div>
                <div className="text-xs text-[#b5b8c2] mt-0.5">Сервер не принял ваш вход (после обновления безопасности старые входы сброшены). Статистика никуда не делась — она появится сразу после входа.</div>
              </div>
              <button
                onClick={async () => { await logout(); openLoginModal(); }}
                className="px-4 py-2 rounded-xl bg-[#e50938] hover:bg-[#ff1a4a] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Войти заново
              </button>
            </div>
          )}

          {error && !authExpired && (
            <div className="rounded-2xl px-4 py-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              Не удалось загрузить статистику: {error}
            </div>
          )}

          {/* Subheader Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#8a8d98] bg-white/[0.02] border border-white/[0.06] rounded-2xl px-4 py-3">
            <div className="flex items-center gap-3">
              <span>Данные обновлены: <strong className="text-white">{lastUpdated || 'только что'}</strong></span>
              <span>•</span>
              <span className="flex items-center gap-1 text-amber-400">
                <Clock className="w-3.5 h-3.5" />
                Время: Казахстан (UTC+5) • Смена суток в 00:00
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Сбор статистики активен
            </div>
          </div>

          {/* 5 KPI Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
            {/* Card 1: Total Visits Today */}
            <div className="bg-[#101018] border border-white/[0.08] p-4 sm:p-5 rounded-2xl relative overflow-hidden group">
              <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
                <span className="font-bold tracking-wide uppercase text-[10px]">Всего заходов (сегодня)</span>
                <Eye className="w-4 h-4 text-[#e50938]" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-[#e50938]">
                {formatNumber(stats?.todayViews)}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#8a8d98] pt-2 border-t border-white/[0.06]">
                <span>Вчера: <strong className="text-white">{formatNumber(stats?.yesterdayViews)}</strong></span>
                <span>Всего: <strong className="text-white">{formatNumber(stats?.totalViews)}</strong></span>
              </div>
            </div>

            {/* Card 2: Video Play Launches Today */}
            <div className="bg-[#101018] border border-emerald-500/20 p-4 sm:p-5 rounded-2xl relative overflow-hidden group">
              <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
                <span className="font-bold tracking-wide uppercase text-[10px]">Запусков серий (сегодня)</span>
                <Play className="w-4 h-4 text-emerald-400 fill-emerald-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                {formatNumber(stats?.todayPlays)}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#8a8d98] pt-2 border-t border-white/[0.06]">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold">
                  CR {stats?.playConversion || 0}%
                </span>
                <span>Вчера: <strong className="text-white">{formatNumber(stats?.yesterdayPlays)}</strong></span>
              </div>
            </div>

            {/* Card 3: Visited Without Play */}
            <div className="bg-[#101018] border border-amber-500/20 p-4 sm:p-5 rounded-2xl relative overflow-hidden group">
              <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
                <span className="font-bold tracking-wide uppercase text-[10px]">Просто зашли (без запуска)</span>
                <Activity className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-amber-400">
                {formatNumber(stats?.todayViewsWithoutPlay)}
              </div>
              <p className="mt-2 text-[11px] text-[#8a8d98] pt-2 border-t border-white/[0.06] line-clamp-1">
                Открыли страницу, но не нажали Play
              </p>
            </div>

            {/* Card 4: Unique Visitors Today */}
            <div className="bg-[#101018] border border-sky-500/20 p-4 sm:p-5 rounded-2xl relative overflow-hidden group">
              <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
                <span className="font-bold tracking-wide uppercase text-[10px]">Уникальных зрителей</span>
                <Users className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-sky-400">
                {formatNumber(stats?.uniqueVisitors)}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#8a8d98] pt-2 border-t border-white/[0.06]">
                <span>Вчера: <strong className="text-white">{formatNumber(stats?.yesterdayUnique)}</strong></span>
                <span>За 7 дней: <strong className="text-white">{formatNumber(stats?.totalUnique7Days)}</strong></span>
              </div>
            </div>

            {/* Card 5: Users Link */}
            <div className="col-span-2 md:col-span-1 bg-[#101018] border border-white/[0.08] p-4 sm:p-5 rounded-2xl relative overflow-hidden group flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-gray-400 text-xs mb-2">
                  <span className="font-bold tracking-wide uppercase text-[10px]">База аккаунтов</span>
                  <ShieldCheck className="w-4 h-4 text-[#e50938]" />
                </div>
                <div className="text-xs text-gray-400">
                  Управление правами и списком пользователей
                </div>
              </div>
              <Link 
                href="/admin"
                className="mt-3 text-xs font-bold text-[#ff2a55] hover:underline flex items-center justify-between"
              >
                <span>В админку</span>
                <span>→</span>
              </Link>
            </div>
          </div>

          {/* 7-Day Chart Section */}
          <div className="bg-[#101018] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#e50938]" />
                  Динамика просмотров и реальных запусков (последние 7 дней)
                </h2>
                <p className="text-xs text-[#8a8d98]">
                  Сравнение заходов на страницы (красная линия), реальных запусков плеера (зелёная линия) и уникальных зрителей
                </p>
              </div>
              <span className="text-xs text-[#8a8d98] px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 self-start sm:self-auto">
                Последние 7 дней
              </span>
            </div>

            <div className="w-full h-72 sm:h-80 relative">
              <canvas ref={canvasRef} />
            </div>
          </div>

          {/* Real-Time Live Feed Table */}
          <div className="bg-[#101018] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Лента реальных действий посетителей (LIVE)
                </h3>
                <p className="text-xs text-[#8a8d98]">
                  Показывает, кто заходил, с какого гаджета и нажал ли кнопку Play
                </p>
              </div>

              {/* Search Box */}
              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по IP, серии или устройству..."
                  className="w-full pl-9 pr-3 py-2 bg-white/[0.05] border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-[#e50938]"
                />
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/[0.06]">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'all'
                    ? 'bg-[#e50938] text-white shadow-md'
                    : 'bg-white/[0.05] text-gray-400 hover:text-white'
                }`}
              >
                Все события ({stats?.recentEvents?.length || 0})
              </button>

              <button
                onClick={() => setActiveTab('play')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'play'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-white/[0.05] text-gray-400 hover:text-white'
                }`}
              >
                <Play className="w-3 h-3 fill-current" />
                Только запуски Play ({stats?.recentEvents?.filter(e => e.statusType === 'play').length || 0})
              </button>

              <button
                onClick={() => setActiveTab('view_only')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'view_only'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-white/[0.05] text-gray-400 hover:text-white'
                }`}
              >
                Без запуска ({stats?.recentEvents?.filter(e => e.statusType === 'view_only').length || 0})
              </button>

              <button
                onClick={() => setActiveTab('mobile')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'mobile'
                    ? 'bg-sky-600 text-white shadow-md'
                    : 'bg-white/[0.05] text-gray-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3 h-3" />
                Мобильные ({stats?.recentEvents?.filter(e => e.isMobile).length || 0})
              </button>
            </div>

            {/* Events List */}
            <div className="space-y-2 pt-2">
              {filteredEvents.length === 0 ? (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Нет событий, удовлетворяющих фильтру
                </div>
              ) : (
                filteredEvents.map((event) => (
                  <div
                    key={event.id}
                    className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        event.statusType === 'play'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-white/[0.06] text-gray-400 border border-white/10'
                      }`}>
                        {event.statusType === 'play' ? (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">
                            {event.title}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#8a8d98]">
                          <span className="flex items-center gap-1 text-gray-300">
                            {event.isMobile ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                            {event.device}
                          </span>
                          <span>•</span>
                          <span className="font-mono text-[11px] text-gray-400">
                            IP: {event.ip}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                        event.statusType === 'play'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      }`}>
                        {event.statusText}
                      </span>
                      <span className="text-xs text-gray-500 font-medium">
                        {formatTimeAgo(event.visitedAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
