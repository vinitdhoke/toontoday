'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserProfile } from '@toontoday/shared';
import { API_BASE, api } from '@/lib/api';
import { Loader } from './Loader';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  googleConfigured: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  continueAsGuest: () => Promise<UserProfile | null>;
  loginWithGoogle: () => void;
  logout: () => Promise<void>;
  ensureSession: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        setUser(res.user);
        setGoogleConfigured(res.googleConfigured);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const continueAsGuest = useCallback(async () => {
    const res = await api.continueAsGuest();
    setUser(res.user);
    setAuthModalOpen(false);
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(() => {
    window.location.href = `${API_BASE}/auth/google`;
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const ensureSession = useCallback(async () => {
    if (user) return user;
    return continueAsGuest();
  }, [user, continueAsGuest]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        googleConfigured,
        authModalOpen,
        setAuthModalOpen,
        continueAsGuest,
        loginWithGoogle,
        logout,
        ensureSession,
      }}
    >
      {children}
      {authModalOpen && <AuthModal />}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

function AuthModal() {
  const { setAuthModalOpen, continueAsGuest, loginWithGoogle, googleConfigured } =
    useAuth();
  const [busy, setBusy] = useState(false);

  const handleGuest = async () => {
    setBusy(true);
    try {
      await continueAsGuest();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#131722] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold text-white">Sign in to toontoday</h2>
        <p className="mt-1.5 text-sm text-gray-400">
          Sync your bookmarks and reading progress across devices with Google, or
          jump right in as a guest.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={loginWithGoogle}
            disabled={!googleConfigured}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {googleConfigured
              ? 'Continue with Google'
              : 'Google OAuth (Configure keys in .env)'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/10" />
            <span className="mx-3 text-xs uppercase text-gray-500">or</span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          <button
            type="button"
            onClick={handleGuest}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
          >
            {busy && <Loader size="sm" showLabel={false} />}
            {busy ? 'Starting guest session...' : 'Continue as a Guest'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          className="mt-4 w-full text-center text-xs text-gray-500 hover:text-gray-300"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
