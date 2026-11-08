'use client';

import React, { useState, useEffect } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, CheckCircle2, ShieldCheck, ArrowLeft, RotateCw } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

export default function AuthModal() {
  const { 
    isAuthModalOpen, 
    authModalTab, 
    pendingVerificationEmail, 
    closeAuthModal, 
    login, 
    register, 
    verifyEmail, 
    resendCode 
  } = useAuth();

  const [activeTab, setActiveTab] = useState(authModalTab || 'login'); // 'login' | 'register' | 'verify'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    setActiveTab(authModalTab || 'login');
    if (pendingVerificationEmail) {
      setEmail(pendingVerificationEmail);
    }
    setError('');
    setSuccessMsg('');
  }, [authModalTab, isAuthModalOpen, pendingVerificationEmail]);

  useEffect(() => {
    let timer;
    if (activeTab === 'verify' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [activeTab, countdown]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (activeTab === 'login') {
        await login(email, password);
      } else if (activeTab === 'register') {
        const result = await register(email, password, name);
        if (result?.requiresVerification) {
          setActiveTab('verify');
          setCountdown(60);
          setCanResend(false);
          setSuccessMsg('Код подтверждения отправлен на вашу почту!');
        }
      } else if (activeTab === 'verify') {
        await verifyEmail(email, verificationCode);
      }
    } catch (err) {
      setError(err.message || 'Произошла ошибка');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      await resendCode(email);
      setSuccessMsg('Новый код отправлен на вашу почту!');
      setCountdown(60);
      setCanResend(false);
    } catch (err) {
      setError(err.message || 'Не удалось отправить код повторно');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-[#12212a] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl overflow-hidden"
      >
        {/* Glow Line on Top */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#e50938] via-[#ff2a55] to-[#e50938]" />

        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#e50938]/15 border border-[#e50938]/30 mb-3 shadow-lg shadow-[#e50938]/20">
            <ShieldCheck className="w-6 h-6 text-[#e50938]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            {activeTab === 'login' && 'Вход в аккаунт'}
            {activeTab === 'register' && 'Регистрация'}
            {activeTab === 'verify' && 'Подтверждение почты'}
          </h2>
          <p className="text-xs text-[#9aabb3] mt-1">
            {activeTab === 'login' && 'Войдите для доступа к истории и панели управления'}
            {activeTab === 'register' && 'Создайте аккаунт в фан-портале Декстера'}
            {activeTab === 'verify' && `Введите код, отправленный на ${email}`}
          </p>
        </div>

        {/* Tab Switcher (Login / Register) */}
        {activeTab !== 'verify' && (
          <div className="flex p-1 bg-white/[0.05] rounded-xl mb-5 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => { setActiveTab('login'); setError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'login'
                  ? 'bg-[#e50938] text-white shadow-md'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('register'); setError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'register'
                  ? 'bg-[#e50938] text-white shadow-md'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Регистрация
            </button>
          </div>
        )}

        {/* Alert Messages */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {activeTab === 'register' && (
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">Ваше имя</label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Декстер Морган"
                  className="w-full pl-10 pr-4 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-[#e50938] transition-colors"
                />
              </div>
            </div>
          )}

          {activeTab !== 'verify' && (
            <>
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="morgan@dexterverse.online"
                    className="w-full pl-10 pr-4 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-[#e50938] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Пароль</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-[#e50938] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'verify' && (
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5 text-center">
                6-значный код подтверждения
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full text-center tracking-[8px] font-mono text-2xl py-3 bg-white/[0.05] border border-[#e50938]/40 rounded-xl text-white focus:outline-none focus:border-[#e50938] transition-colors"
              />
              <div className="mt-3 text-center">
                {canResend ? (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={submitting}
                    className="text-xs text-[#ff2a55] hover:underline font-bold"
                  >
                    Отправить код повторно
                  </button>
                ) : (
                  <span className="text-xs text-gray-500">
                    Повторный код через {countdown} сек.
                  </span>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#e50938] hover:bg-[#ff1a47] text-white font-bold text-sm shadow-lg shadow-[#e50938]/30 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Загрузка...' : (
              activeTab === 'login' ? 'Войти' : 
              activeTab === 'register' ? 'Зарегистрироваться' : 
              'Подтвердить и войти'
            )}
          </button>
        </form>

        {activeTab === 'verify' && (
          <div className="mt-4 text-center">
            <button
              onClick={() => setActiveTab('login')}
              className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Вернуться ко входу</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
