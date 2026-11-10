'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Star, Send, Trash2, LogIn } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч назад`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} дн назад`;
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Real reviews stored on the server (no generated / fake entries)
export default function ReviewsSection({ seriesTitle = 'Декстер', seriesSlug = 'dexter' }) {
  const { user, openLoginModal } = useAuth();
  const [data, setData] = useState({ reviews: [], count: 0, avg: null, canModerate: false });
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reviews?series=${encodeURIComponent(seriesSlug)}`, { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } catch {}
    setLoading(false);
  }, [seriesSlug]);

  useEffect(() => { load(); }, [load, user?.id]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!rating) { setError('Поставьте оценку от 1 до 10'); return; }
    if (text.trim().length < 10) { setError('Напишите хотя бы пару предложений'); return; }
    setSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ series: seriesSlug, text, rating })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Не удалось отправить');
      setText('');
      setRating(0);
      await load();
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  };

  const remove = async (id) => {
    if (!confirm('Удалить отзыв?')) return;
    await fetch(`/api/reviews?series=${encodeURIComponent(seriesSlug)}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    load();
  };

  return (
    <section id="reviews" className="scroll-mt-28 w-full mb-16">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <span className="kn-section-icon"><MessageSquare className="w-4 h-4" /></span>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Отзывы зрителей {data.count > 0 && <span className="text-[#a3a3ad] font-semibold">({data.count})</span>}
            </h2>
            <p className="text-xs text-[#a3a3ad]">Что думают о «{seriesTitle}» зрители этого сайта</p>
          </div>
        </div>
        {data.avg && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl kn-surface shrink-0">
            <Star className="w-5 h-5 fill-[#f5c518] text-[#f5c518]" />
            <span className="text-xl font-[900] text-white">{data.avg}</span>
            <span className="text-[11px] text-[#a3a3ad] leading-tight">из 10<br />{data.count} оценок</span>
          </div>
        )}
      </div>

      {/* Form */}
      {user ? (
        <form onSubmit={submit} className="kn-surface rounded-2xl p-4 sm:p-5 mb-6">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <span className="text-xs text-[#a3a3ad]">Ваша оценка:</span>
            <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  type="button"
                  key={n}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setRating(n)}
                  className="p-0.5 cursor-pointer"
                  aria-label={`Оценка ${n}`}
                >
                  <Star className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                    n <= (hover || rating) ? 'fill-[#f5c518] text-[#f5c518]' : 'text-[#3a3a48]'
                  }`} />
                </button>
              ))}
            </div>
            {rating > 0 && <span className="text-sm font-bold text-white">{rating}/10</span>}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1500}
            rows={3}
            placeholder="Поделитесь впечатлениями о сериале или конкретной серии. Без спойлеров к финалам, пожалуйста :)"
            className="w-full bg-[#0a0a0c] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-white placeholder-[#8a8a94] focus:outline-none focus:border-[#c8102e] resize-y"
          />
          <div className="flex items-center justify-between gap-3 mt-3">
            <span className={`text-xs ${error ? 'text-rose-400' : 'text-[#8a8a94]'}`}>
              {error || `Публикуется от имени ${user.name || user.email.split('@')[0]}`}
            </span>
            <button
              type="submit"
              disabled={sending}
              className="h-10 px-5 rounded-xl bg-[#c8102e] hover:bg-[#e3173a] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Отправка…' : 'Опубликовать'}
            </button>
          </div>
        </form>
      ) : (
        <button
          onClick={openLoginModal}
          className="w-full kn-surface kn-surface-hover rounded-2xl p-5 mb-6 flex items-center justify-center gap-2 text-sm font-semibold text-[#d1d5db] cursor-pointer"
        >
          <LogIn className="w-4 h-4 text-[#c8102e]" />
          Войдите, чтобы оставить отзыв и оценку
        </button>
      )}

      {/* List */}
      {loading ? (
        <div className="grid gap-3">
          {[0, 1].map((i) => <div key={i} className="h-24 rounded-2xl bg-[#151518] animate-pulse" />)}
        </div>
      ) : data.reviews.length === 0 ? (
        <div className="kn-surface rounded-2xl p-8 text-center">
          <p className="text-white font-semibold">Пока нет ни одного отзыва</p>
          <p className="text-xs text-[#a3a3ad] mt-1">Станьте первым, кто расскажет о «{seriesTitle}»</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {data.reviews.map((r) => (
            <article key={r.id} className="kn-surface rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-[#c8102e]/15 text-[#ff4b72] grid place-items-center text-sm font-bold uppercase shrink-0">
                    {r.author[0]}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{r.author}</div>
                    <div className="text-[11px] text-[#a3a3ad]">{timeAgo(r.createdAt)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${
                    r.rating >= 8 ? 'bg-emerald-500/15 text-emerald-400' : r.rating >= 5 ? 'bg-amber-500/15 text-amber-400' : 'bg-rose-500/15 text-rose-400'
                  }`}>
                    <Star className="w-3 h-3 fill-current" /> {r.rating}
                  </span>
                  {(r.own || data.canModerate) && (
                    <button onClick={() => remove(r.id)} className="p-1.5 rounded-lg text-[#8a8a94] hover:text-rose-400 hover:bg-white/[0.05] cursor-pointer" title="Удалить">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#c9c9d0] leading-relaxed whitespace-pre-line break-words">{r.text}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
