'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  Users, 
  BarChart2, 
  ShieldCheck, 
  Trash2, 
  ArrowLeft, 
  RotateCw, 
  CheckCircle2, 
  XCircle, 
  Search, 
  UserCheck, 
  UserX,
  Mail,
  Calendar,
  Lock,
  Tv
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
}

export default function AdminUsersPage() {
  const { user, isAdmin, loading: authLoading, openLoginModal } = useAuth();
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch('/api/admin/users', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Ошибка доступа к панели управления');
      }

      const data = await res.json();
      setUsers(data.users || []);
      setStats(data.stats || null);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (isAdmin) {
        fetchUsers();
      } else {
        setLoading(false);
      }
    }
  }, [authLoading, isAdmin]);

  const handleDeleteUser = async (userId, userEmail) => {
    if (!confirm(`Вы действительно хотите удалить аккаунт ${userEmail}?`)) return;
    setActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка удаления');
      setUsers(data.users || []);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleVerify = async (userId) => {
    setActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ userId, action: 'toggle-verified' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка изменения');
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isVerified: data.isVerified } : u));
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleAdmin = async (userId) => {
    if (!confirm('Изменить статус администратора для этого пользователя?')) return;
    setActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ userId, action: 'toggle-admin' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка изменения');
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...data.user } : u));
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (u.email || '').toLowerCase().includes(q) || (u.name || '').toLowerCase().includes(q);
    });
  }, [users, searchQuery]);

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
            Панель управления пользователями доступна только администраторам.
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={openLoginModal}
              className="w-full py-3 rounded-xl bg-[#e50938] hover:bg-[#ff1a47] font-bold text-sm shadow-lg shadow-[#e50938]/30 transition-all cursor-pointer"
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
    <div className="min-h-screen bg-[#09090d] text-white pb-20">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-[#09090d]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#e50938] to-[#600015] flex items-center justify-center shadow-lg shadow-[#e50938]/30 border border-[#e50938]/50">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black tracking-wide text-white">
                Пользователи Dexterverse
              </h1>
              <p className="text-[11px] text-[#8a8d98] hidden sm:block">
                Управление зарегистрированными аккаунтами и ролями
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/analytics"
              className="px-3.5 py-2 rounded-xl bg-[#e50938]/15 hover:bg-[#e50938]/25 border border-[#e50938]/30 text-xs font-bold text-[#ff4b72] flex items-center gap-1.5 transition-all"
            >
              <BarChart2 className="w-4 h-4" />
              <span>Аналитика Live</span>
            </Link>

            <button
              onClick={fetchUsers}
              disabled={loading || actionLoading}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Обновить</span>
            </button>

            <Link
              href="/"
              className="px-3.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/10 border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>В портал</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {/* Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#101018] border border-white/[0.08] p-4 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-gray-400">Всего аккаунтов</span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {stats?.totalUsers || users.length}
            </div>
          </div>

          <div className="bg-[#101018] border border-emerald-500/20 p-4 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-emerald-400">Подтвержденных</span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1">
              {stats?.verifiedUsers || 0}
            </div>
          </div>

          <div className="bg-[#101018] border border-amber-500/20 p-4 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-amber-400">Ожидают код</span>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">
              {stats?.unverifiedUsers || 0}
            </div>
          </div>

          <div className="bg-[#101018] border border-[#e50938]/30 p-4 rounded-2xl">
            <span className="text-[10px] uppercase font-bold text-[#ff4b72]">Администраторов</span>
            <div className="text-2xl sm:text-3xl font-black text-[#ff4b72] mt-1">
              {stats?.adminCount || 1}
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-[#101018] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-white">Список пользователей</h2>
              <p className="text-xs text-gray-400">Управление статусами, подтверждением и ролями</p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по email или имени..."
                className="w-full pl-9 pr-3 py-2 bg-white/[0.05] border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-[#e50938]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-gray-400 uppercase text-[10px] font-bold">
                  <th className="py-3 px-3">Пользователь</th>
                  <th className="py-3 px-3">Роль</th>
                  <th className="py-3 px-3">Почта</th>
                  <th className="py-3 px-3">Дата регистрации</th>
                  <th className="py-3 px-3 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-500">
                      Пользователи не найдены
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-white text-sm">{u.name || 'Без имени'}</div>
                        <div className="text-gray-400 text-[11px] font-mono">{u.email}</div>
                      </td>
                      <td className="py-3 px-3">
                        {u.isAdmin || u.role === 'admin' ? (
                          <span className="px-2 py-0.5 rounded-md bg-[#e50938]/20 text-[#ff4b72] border border-[#e50938]/30 font-bold text-[10px] uppercase">
                            Admin
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-gray-300 font-bold text-[10px] uppercase">
                            User
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {u.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Подтверждена
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold text-[11px]">
                            <XCircle className="w-3.5 h-3.5" />
                            Не подтверждена
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-400">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleToggleVerify(u.id)}
                            title="Переключить подтверждение почты"
                            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                          >
                            {u.isVerified ? <UserX className="w-3.5 h-3.5 text-amber-400" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-400" />}
                          </button>

                          <button
                            onClick={() => handleToggleAdmin(u.id)}
                            title="Сделать админом / убрать админа"
                            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#ff4b72]" />
                          </button>

                          <button
                            onClick={() => handleDeleteUser(u.id, u.email)}
                            title="Удалить аккаунт"
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
