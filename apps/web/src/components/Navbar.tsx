'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bookmark, Compass, Home, LogOut, Search, User } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Loader } from './Loader';
import { subscribePendingRequests } from '@/lib/api';

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, setAuthModalOpen, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [hasPendingRequests, setHasPendingRequests] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribePendingRequests((count) => {
      setHasPendingRequests(count > 0);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/browse?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/browse');
    }
  };

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition ${
      active
        ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30'
        : 'text-gray-400 hover:bg-white/5 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090b10]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-5">
          <Link href="/" className="group flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/20 transition group-hover:scale-105">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  d="M4 5.5C4 4.67 4.67 4 5.5 4H11v16H5.5C4.67 20 4 19.33 4 18.5V5.5Z"
                  fill="currentColor"
                  fillOpacity="0.92"
                />
                <path
                  d="M13 4h5.5C19.33 4 20 4.67 20 5.5v7.25l-3.5-2.1-3.5 2.1V4Z"
                  fill="currentColor"
                  fillOpacity="0.65"
                />
                <path
                  d="M13 15.5l3.5-2.1 3.5 2.1V18.5c0 .83-.67 1.5-1.5 1.5H13v-4.5Z"
                  fill="#FDE047"
                />
              </svg>
            </span>
            <span className="tracking-tight">
              toon<span className="bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">today</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1.5 md:flex">
            <Link href="/" className={navLinkClass(pathname === '/')}>
              <Home className="h-4 w-4" />
              Home
            </Link>
            <Link href="/browse" className={navLinkClass(pathname.startsWith('/browse'))}>
              <Compass className="h-4 w-4" />
              Browse
            </Link>
            <Link href="/library" className={navLinkClass(pathname.startsWith('/library'))}>
              <Bookmark className="h-4 w-4" />
              Library
            </Link>
          </nav>
        </div>

        <form onSubmit={handleSearch} className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, authors..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#111520]/90 py-2 pl-10 pr-10 text-sm text-white placeholder-gray-500 outline-none transition focus:border-indigo-500/60 focus:bg-[#111520] focus:ring-2 focus:ring-indigo-500/20"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 sm:inline-block">
            /
          </kbd>
        </form>

        <div className="flex items-center gap-2">
          {hasPendingRequests && (
            <Loader
              size="sm"
              label="Loading data"
              showLabel={false}
              className="px-1"
            />
          )}
          <Link
            href="/browse"
            title="Browse"
            className="rounded-xl border border-white/[0.08] bg-[#111520] p-2 text-gray-300 md:hidden"
          >
            <Compass className="h-4 w-4" />
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/library"
                className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111520] px-3 py-1.5 text-sm font-medium text-gray-200 transition hover:border-white/20 hover:bg-[#181d2c]"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="h-4 w-4 text-indigo-400" />
                )}
                <span className="hidden sm:inline max-w-[120px] truncate">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="rounded-xl border border-white/[0.08] bg-[#111520] p-2 text-gray-400 transition hover:border-white/20 hover:bg-[#181d2c] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-110"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
