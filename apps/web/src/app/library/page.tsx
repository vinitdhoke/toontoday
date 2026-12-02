'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Clock, Trash2 } from 'lucide-react';
import type { BookmarkEntry, ReadingHistoryEntry } from '@toontoday/shared';
import { api } from '@/lib/api';
import { Loader } from '@/components/Loader';
import { useAuth } from '@/components/AuthProvider';

export default function LibraryPage() {
  const { user, loading: authLoading, setAuthModalOpen } = useAuth();
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [tab, setTab] = useState<'bookmarks' | 'history'>('bookmarks');
  const [loading, setLoading] = useState(false);

  const loadData = () => {
    if (!user) return;
    setLoading(true);
    Promise.all([api.getLibrary(), api.getHistory()])
      .then(([lib, hist]) => {
        setBookmarks(lib.items);
        setHistory(hist.items);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const handleRemove = async (titleId: string) => {
    await api.removeBookmark(titleId);
    setBookmarks((prev) => prev.filter((b) => b.titleId !== titleId));
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-white/[0.06] bg-[#131722]/60">
        <Loader size="lg" label="Checking session..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#131722] p-8 text-center">
        <Bookmark className="mx-auto h-10 w-10 text-indigo-400" />
        <h1 className="mt-4 text-2xl font-bold text-white">Your Personal Library</h1>
        <p className="mt-2 text-sm text-gray-400">
          Sign in with Google to sync across devices, or continue as a guest to save
          bookmarks and reading history locally.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-6 rounded-xl bg-indigo-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          Sign In or Continue as Guest
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Library</h1>
          <p className="text-sm text-gray-400">
            Signed in as {user.name} {user.isGuest ? '(Guest)' : ''}
          </p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-[#131722] p-1">
          <button
            type="button"
            onClick={() => setTab('bookmarks')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === 'bookmarks'
                ? 'bg-indigo-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Bookmarks ({bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              tab === 'history'
                ? 'bg-indigo-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            History ({history.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-white/[0.06] bg-[#131722]/60">
          <Loader size="lg" label="Loading library..." />
        </div>
      ) : tab === 'bookmarks' ? (
        bookmarks.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#131722] p-12 text-center text-gray-400">
            No bookmarks yet. Browse manga or manhwa and add them to your library!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {bookmarks.map((item) => (
              <div
                key={item.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-white/5 bg-[#131722]"
              >
                <Link href={`/title/${item.titleId}`} className="aspect-[3/4] bg-[#1b2130]">
                  {item.coverUrl && (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemove(item.titleId)}
                  title="Remove bookmark"
                  className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-gray-300 opacity-0 transition hover:bg-red-500 hover:text-white group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <div className="p-3">
                  <span className="text-[10px] font-bold uppercase text-indigo-400">
                    {item.status.replace(/_/g, ' ')}
                  </span>
                  <Link
                    href={`/title/${item.titleId}`}
                    className="mt-0.5 line-clamp-2 text-sm font-semibold text-gray-100 hover:text-indigo-300"
                  >
                    {item.title}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#131722] p-12 text-center text-gray-400">
          No reading history yet. Start reading any chapter to track your progress!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {history.map((item) => (
            <Link
              key={item.id}
              href={`/read/${item.titleId}/${item.chapterId}`}
              className="flex items-center gap-4 rounded-xl border border-white/5 bg-[#131722] p-3 transition hover:border-indigo-500/40"
            >
              <img
                src={item.coverUrl}
                alt={item.title}
                loading="lazy"
                className="h-20 w-14 shrink-0 rounded-lg object-cover bg-[#1b2130]"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-xs font-medium text-indigo-400">
                  Chapter {item.chapterNumber ?? '?'} • Page {item.pageIndex + 1}/
                  {item.totalPages || '?'}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {new Date(item.readAt).toLocaleString()}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
