'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login'); // 'login' | 'register' | 'verify'
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

  // Check current session on mount and restore user
  useEffect(() => {
    try {
      const cached = localStorage.getItem('dexterverse_user');
      if (cached) {
        setUser(JSON.parse(cached));
      }
    } catch {}

    async function checkAuth(retryCount = 0) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
        const res = await fetch('/api/auth/me', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
          cache: 'no-store'
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            try {
              localStorage.setItem('dexterverse_user', JSON.stringify(data.user));
              if (data.token) {
                localStorage.setItem('dexterverse_token', data.token);
              }
            } catch {}
          } else {
            // Server answered and says there is no valid session: drop the
            // cached profile, otherwise the UI shows "logged in as admin"
            // while every admin API call fails with 403.
            setUser(null);
            try {
              localStorage.removeItem('dexterverse_token');
              localStorage.removeItem('dexterverse_user');
            } catch {}
          }
        }
      } catch (err) {
        console.warn('Network error during auth check:', err);
      } finally {
        setLoading(false);
      }
    }

    checkAuth();
  }, []);

  const openLoginModal = useCallback(() => {
    setAuthModalTab('login');
    setIsAuthModalOpen(true);
  }, []);

  const openRegisterModal = useCallback(() => {
    setAuthModalTab('register');
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setPendingVerificationEmail('');
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      if (data.requiresVerification) {
        setPendingVerificationEmail(email);
        setAuthModalTab('verify');
        throw new Error(data.error || 'Требуется подтверждение почты');
      }
      throw new Error(data.error || 'Неверный email или пароль');
    }

    setUser(data.user);
    try {
      localStorage.setItem('dexterverse_user', JSON.stringify(data.user));
      if (data.token) localStorage.setItem('dexterverse_token', data.token);
    } catch {}
    closeAuthModal();
    return data.user;
  }, [closeAuthModal]);

  const register = useCallback(async (email, password, name) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ошибка регистрации');
    }

    if (data.user) {
      setUser(data.user);
      try {
        localStorage.setItem('dexterverse_user', JSON.stringify(data.user));
        if (data.token) localStorage.setItem('dexterverse_token', data.token);
      } catch {}
      closeAuthModal();
      return data;
    }

    if (data.requiresVerification) {
      setPendingVerificationEmail(email);
      setAuthModalTab('verify');
      return data;
    }

    return data;
  }, [closeAuthModal]);

  const verifyEmail = useCallback(async (email, code) => {
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ошибка подтверждения');
    }

    setUser(data.user);
    try {
      localStorage.setItem('dexterverse_user', JSON.stringify(data.user));
      if (data.token) localStorage.setItem('dexterverse_token', data.token);
    } catch {}
    closeAuthModal();
    return data.user;
  }, [closeAuthModal]);

  const resendCode = useCallback(async (email) => {
    const res = await fetch('/api/auth/resend-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ошибка отправки кода');
    }
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dexterverse_token') : null;
      await fetch('/api/auth/logout', { 
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
    } catch {}

    setUser(null);
    try {
      localStorage.removeItem('dexterverse_token');
      localStorage.removeItem('dexterverse_user');
    } catch {}
  }, []);

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.isAdmin || user.email === 'ismagulshakarim0909@gmail.com' || user.email === 'sultan.zhumabek2003@gmail.com')
  );

  return (
    <AuthContext.Provider value={{
      user,
      isAdmin,
      loading,
      isAuthModalOpen,
      authModalTab,
      pendingVerificationEmail,
      openLoginModal,
      openRegisterModal,
      closeAuthModal,
      login,
      register,
      verifyEmail,
      resendCode,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
