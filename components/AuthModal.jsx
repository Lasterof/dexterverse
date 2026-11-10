'use client';

import React, { useState, useEffect } from 'react';
import { Mail, Lock, User, Eye, EyeOff, ShieldCheck, ArrowLeft } from 'lucide-react';
import Modal from '@/components/Modal';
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

  const field = 'w-full h-11 bg-white/[0.05] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-blood transition-colors';
  const label = 'block text-[13px] font-bold text-soft mb-1.5';
  const tabBtn = (active) => `flex-1 h-10 text-[13px] font-bold rounded-lg transition-colors cursor-pointer ${active ? 'bg-blood text-white shadow-md' : 'text-muted hover:text-white'}`;

  return (
    <Modal
      isOpen={isAuthModalOpen}
      onClose={closeAuthModal}
      labelledBy="auth-title"
      className="max-w-md bg-ink-raised border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl"
    >
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blood via-blood-text to-blood" aria-hidden="true" />

      <div className="text-center mb-6">
        <div className="inline-grid place-items-center w-12 h-12 rounded-2xl bg-blood/15 border border-blood/30 mb-3">
          <ShieldCheck className="w-6 h-6 text-blood-text" aria-hidden="true" />
        </div>
        <h2 id="auth-title" className="text-xl sm:text-2xl font-black text-white">
          {activeTab === 'login' && 'Вход в аккаунт'}
          {activeTab === 'register' && 'Регистрация'}
          {activeTab === 'verify' && 'Подтверждение почты'}
        </h2>
        <p className="text-[13px] text-muted mt-1">
          {activeTab === 'login' && 'История просмотра и избранное на всех ваших устройствах'}
          {activeTab === 'register' && 'Аккаунт сохранит историю просмотра и избранное'}
          {activeTab === 'verify' && `Введите код, отправленный на ${email}`}
        </p>
      </div>

      {activeTab !== 'verify' && (
        <div className="flex p-1 bg-white/[0.05] rounded-xl mb-5 border border-white/[0.08]" role="group" aria-label="Вход или регистрация">
          <button type="button" aria-pressed={activeTab === 'login'} onClick={() => { setActiveTab('login'); setError(''); }} className={tabBtn(activeTab === 'login')}>
            Вход
          </button>
          <button type="button" aria-pressed={activeTab === 'register'} onClick={() => { setActiveTab('register'); setError(''); }} className={tabBtn(activeTab === 'register')}>
            Регистрация
          </button>
        </div>
      )}

      <div aria-live="polite">
        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[13px] font-semibold">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[13px] font-semibold">
            {successMsg}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {activeTab === 'register' && (
          <div>
            <label htmlFor="auth-name" className={label}>Ваше имя</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dim" aria-hidden="true" />
              <input
                id="auth-name"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Декстер Морган"
                className={`${field} pl-10 pr-4`}
              />
            </div>
          </div>
        )}

        {activeTab !== 'verify' && (
          <>
            <div>
              <label htmlFor="auth-email" className={label}>Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dim" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`${field} pl-10 pr-4`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className={label}>Пароль</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dim" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={activeTab === 'register' ? 6 : undefined}
                  maxLength={200}
                  autoComplete={activeTab === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  aria-describedby={activeTab === 'register' ? 'auth-password-hint' : undefined}
                  className={`${field} pl-10 pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 grid place-items-center text-muted hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {activeTab === 'register' && <p id="auth-password-hint" className="mt-1.5 text-xs text-dim">Не меньше 6 символов</p>}
            </div>
          </>
        )}

        {activeTab === 'verify' && (
          <div>
            <label htmlFor="auth-code" className={`${label} text-center`}>6-значный код подтверждения</label>
            <input
              id="auth-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              required
              maxLength={6}
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full text-center tracking-[8px] font-mono text-2xl py-3 bg-white/[0.05] border border-blood/40 rounded-xl text-white focus:outline-none focus:border-blood transition-colors"
            />
            <div className="mt-3 text-center">
              {canResend ? (
                <button type="button" onClick={handleResend} disabled={submitting} className="text-[13px] text-blood-text hover:underline font-bold cursor-pointer">
                  Отправить код повторно
                </button>
              ) : (
                <span className="text-[13px] text-dim">Повторный код через {countdown} сек.</span>
              )}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="dx-cta w-full h-12 rounded-xl font-bold text-sm disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Загрузка…' : (
            activeTab === 'login' ? 'Войти' :
            activeTab === 'register' ? 'Зарегистрироваться' :
            'Подтвердить и войти'
          )}
        </button>
      </form>

      {activeTab === 'verify' && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Вернуться ко входу</span>
          </button>
        </div>
      )}
    </Modal>
  );
}
