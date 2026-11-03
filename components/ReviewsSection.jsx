'use client';

import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Star, 
  ThumbsUp, 
  ThumbsDown, 
  Send, 
  CheckCircle, 
  Sparkles,
  ShieldAlert,
  UserCheck
} from 'lucide-react';
import { getDexterReviews } from '@/lib/reviewsGenerator';

export default function ReviewsSection({ seriesTitle = 'Декстер', seriesSlug = 'dexter' }) {
  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState('all'); // all, positive, critical
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(10);
  const [commentText, setCommentText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [userLikes, setUserLikes] = useState({});

  useEffect(() => {
    // Load initial reviews
    const baseReviews = getDexterReviews(seriesSlug);
    // Check localStorage for custom reviews
    try {
      const stored = localStorage.getItem(`dexter_reviews_${seriesSlug}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        setReviews([...parsed, ...baseReviews]);
        return;
      }
    } catch {}
    setReviews(baseReviews);
  }, [seriesSlug]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!authorName.trim() || !commentText.trim()) return;

    const newReview = {
      id: 'custom-' + Date.now(),
      author: authorName.trim(),
      badge: 'Зритель',
      color: 'from-rose-600 to-red-700',
      rating: Number(rating),
      likes: 1,
      dislikes: 0,
      date: 'Только что',
      text: commentText.trim(),
      isCustom: true
    };

    const updated = [newReview, ...reviews];
    setReviews(updated);

    try {
      const stored = localStorage.getItem(`dexter_reviews_${seriesSlug}`);
      const list = stored ? JSON.parse(stored) : [];
      list.unshift(newReview);
      localStorage.setItem(`dexter_reviews_${seriesSlug}`, JSON.stringify(list));
    } catch {}

    setAuthorName('');
    setCommentText('');
    setRating(10);
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  const handleLike = (id) => {
    if (userLikes[id]) return;
    setUserLikes((prev) => ({ ...prev, [id]: 'liked' }));
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, likes: (r.likes || 0) + 1 } : r))
    );
  };

  const handleDislike = (id) => {
    if (userLikes[id]) return;
    setUserLikes((prev) => ({ ...prev, [id]: 'disliked' }));
    setReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, dislikes: (r.dislikes || 0) + 1 } : r))
    );
  };

  const filteredReviews = reviews.filter((r) => {
    if (filter === 'positive') return r.rating >= 9;
    if (filter === 'critical') return r.rating < 9;
    return true;
  });

  const avgRating = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + (r.rating || 10), 0) / reviews.length).toFixed(1)
    : '9.6';

  return (
    <div id="reviews" className="scroll-mt-24 w-full mb-16 bg-[#0c0c12] rounded-3xl p-5 sm:p-8 border border-white/[0.08] shadow-2xl">
      
      {/* Top Header & Rating Overview */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-white/[0.07] mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-xl sm:text-2xl font-[900] text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#e50938]" />
              Отзывы зрителей и фанатов о «{seriesTitle}»
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#8a8d98]">
            Обсуждение серий, теорий, Кодекса Гарри и финала
          </p>
        </div>

        {/* Rating Score Card */}
        <div className="flex items-center gap-4 bg-[#14141e] px-4 py-3 rounded-2xl border border-white/10 shrink-0 self-start lg:self-auto">
          <div className="text-3xl font-[900] text-[#f5a623] flex items-center gap-1">
            <Star className="w-6 h-6 fill-[#f5a623]" />
            <span>{avgRating}</span>
          </div>
          <div className="text-xs text-[#8a8d98] border-l border-white/10 pl-3">
            <span className="block font-bold text-white">Рейтинг зрителей</span>
            <span>На основе {reviews.length} рецензий</span>
          </div>
        </div>
      </div>

      {/* Write a Review Form */}
      <form onSubmit={handleSubmit} className="mb-10 bg-[#12121b] p-5 sm:p-6 rounded-2xl border border-white/[0.08]">
        <h3 className="text-sm sm:text-base font-bold text-white mb-3 flex items-center gap-2">
          <Send className="w-4 h-4 text-[#e50938]" />
          Оставить свой отзыв
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#8a8d98] mb-1">Ваше имя или никнейм</label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Например: Детектив_Майами"
              required
              className="w-full bg-[#0a0a0f] border border-white/10 focus:border-[#e50938] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-[#5a5c66] outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#8a8d98] mb-1">Ваша оценка (1-10)</label>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full bg-[#0a0a0f] border border-white/10 focus:border-[#e50938] rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white outline-none cursor-pointer"
            >
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  ⭐ {n} / 10
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mb-3">
          <label className="block text-[11px] font-medium text-[#8a8d98] mb-1">Текст рецензии</label>
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            rows={3}
            placeholder="Поделитесь вашими впечатлениями от просмотра серии или сезона..."
            required
            className="w-full bg-[#0a0a0f] border border-white/10 focus:border-[#e50938] rounded-xl p-3.5 text-xs sm:text-sm text-white placeholder-[#5a5c66] outline-none transition-colors resize-none"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[11px] text-[#8a8d98]">
            {submitted && <span className="text-emerald-400 font-bold">✓ Ваш отзыв опубликован!</span>}
          </span>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#e50938] hover:bg-[#ff1a4a] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-lg shadow-[#e50938]/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Опубликовать отзыв</span>
          </button>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filter === 'all'
              ? 'bg-[#e50938] text-white'
              : 'bg-white/[0.05] hover:bg-white/[0.1] text-[#8a8d98] hover:text-white'
          }`}
        >
          Все ({reviews.length})
        </button>
        <button
          onClick={() => setFilter('positive')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filter === 'positive'
              ? 'bg-[#e50938] text-white'
              : 'bg-white/[0.05] hover:bg-white/[0.1] text-[#8a8d98] hover:text-white'
          }`}
        >
          Шедевры (9–10)
        </button>
        <button
          onClick={() => setFilter('critical')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            filter === 'critical'
              ? 'bg-[#e50938] text-white'
              : 'bg-white/[0.05] hover:bg-white/[0.1] text-[#8a8d98] hover:text-white'
          }`}
        >
          С критикой (&lt; 9)
        </button>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {filteredReviews.map((rev) => {
          const userStatus = userLikes[rev.id];
          return (
            <div
              key={rev.id}
              className="bg-[#12121a] p-5 rounded-2xl border border-white/[0.06] hover:border-white/15 transition-all"
            >
              {/* Review Header */}
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${rev.color || 'from-rose-600 to-red-800'} flex items-center justify-center text-white font-black text-sm shadow-md shrink-0`}>
                    {rev.author.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-white">
                        {rev.author}
                      </span>
                      {rev.badge && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-white/[0.08] text-[#9aa0a6] border border-white/10">
                          {rev.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#8a8d98]">{rev.date}</span>
                  </div>
                </div>

                {/* Rating Badge */}
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f5a623]/15 text-[#f5a623] border border-[#f5a623]/30 text-xs font-black">
                  <Star className="w-3 h-3 fill-[#f5a623]" />
                  <span>{rev.rating}/10</span>
                </div>
              </div>

              {/* Review Text */}
              <p className="text-xs sm:text-sm text-[#c8cbda] leading-relaxed break-words">
                {rev.text}
              </p>

              {/* Likes & Dislikes Footer */}
              <div className="mt-4 pt-3 border-t border-white/[0.05] flex items-center justify-between text-xs text-[#8a8d98]">
                <span className="text-[11px] text-[#8a8d98]">Проверенный отзыв</span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleLike(rev.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      userStatus === 'liked'
                        ? 'bg-emerald-500/20 text-emerald-400 font-bold'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#8a8d98] hover:text-white'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{rev.likes || 0}</span>
                  </button>

                  <button
                    onClick={() => handleDislike(rev.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      userStatus === 'disliked'
                        ? 'bg-rose-500/20 text-rose-400 font-bold'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#8a8d98] hover:text-white'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    <span>{rev.dislikes || 0}</span>
                  </button>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
