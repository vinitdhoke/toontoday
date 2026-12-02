'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Check,
  ExternalLink,
  Search,
  Star,
} from 'lucide-react';
import type {
  BookmarkStatus,
  ChapterSummary,
  TitleDetail,
} from '@toontoday/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const BOOKMARK_LABELS: Record<BookmarkStatus, string> = {
  reading: 'Reading',
  plan_to_read: 'Plan to Read',
  completed: 'Completed',
  dropped: 'Dropped',
};

export default function TitleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, ensureSession } = useAuth();

  const [detail, setDetail] = useState<TitleDetail | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');
  const [chapterFilter, setChapterFilter] = useState('');
  const [bookmarkStatus, setBookmarkStatus] = useState<BookmarkStatus | null>(null);
  const [lastReadChapterId, setLastReadChapterId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getTitle(id),
      api.getChapters(id, { order, limit: 500 }),
    ])
      .then(([t, c]) => {
        setDetail(t);
        setChapters(c.chapters);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load title'))
      .finally(() => setLoading(false));
  }, [id, order]);

  useEffect(() => {
    if (!user) {
      setBookmarkStatus(null);
      setLastReadChapterId(null);
      return;
    }
    api
      .getLibrary()
      .then((res) => {
        const match = res.items.find((b) => b.titleId === id);
        setBookmarkStatus(match?.status ?? null);
      })
      .catch(() => {});
    api
      .getHistory()
      .then((res) => {
        const match = res.items.find((h) => h.titleId === id);
        setLastReadChapterId(match?.chapterId ?? null);
      })
      .catch(() => {});
  }, [user, id]);

  const filteredChapters = useMemo(() => {
    if (!chapterFilter.trim()) return chapters;
    const q = chapterFilter.trim().toLowerCase();
    return chapters.filter(
      (ch) =>
        (ch.chapter ?? '').toLowerCase().includes(q) ||
        (ch.title ?? '').toLowerCase().includes(q)
    );
  }, [chapters, chapterFilter]);

  const handleBookmark = async (status: BookmarkStatus) => {
    if (!detail) return;
    await ensureSession();
    if (bookmarkStatus === status) {
      await api.removeBookmark(detail.id);
      setBookmarkStatus(null);
    } else {
      await api.saveBookmark({
        titleId: detail.id,
        status,
        title: detail.title,
        coverUrl: detail.coverUrl,
        format: detail.format,
      });
      setBookmarkStatus(status);
    }
  };

  if (loading) {
    return <div className="h-[500px] animate-pulse rounded-2xl bg-[#131722]" />;
  }

  if (error || !detail) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center">
        <p className="text-lg font-semibold text-red-300">Failed to load title</p>
        <p className="mt-1 text-sm text-red-200/70">{error}</p>
      </div>
    );
  }

  const firstChapter =
    order === 'asc' ? chapters[0] : chapters[chapters.length - 1];
  const primaryReadId = lastReadChapterId || firstChapter?.id;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131722]">
        {(detail.bannerUrl || detail.coverUrl) && (
          <div className="absolute inset-0 h-56 overflow-hidden">
            <img
              src={detail.bannerUrl || detail.coverUrl}
              alt=""
              className="h-full w-full object-cover opacity-25 blur-sm scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#131722]" />
          </div>
        )}

        <div className="relative z-10 flex flex-col gap-6 p-6 sm:flex-row sm:p-8">
          <div className="w-44 shrink-0 self-center sm:self-start">
            <div className="aspect-[3/4] overflow-hidden rounded-xl bg-[#1b2130] shadow-2xl ring-1 ring-white/15">
              {detail.coverUrl ? (
                <img
                  src={detail.coverUrl}
                  alt={detail.title}
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-gray-500">
                  No Cover
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-indigo-500/30 bg-indigo-500/20 px-2 py-0.5 text-xs font-bold uppercase text-indigo-300">
                {detail.format}
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-medium capitalize text-gray-300">
                {detail.status}
              </span>
              {detail.year && (
                <span className="text-xs text-gray-400">{detail.year}</span>
              )}
              {detail.score && (
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  {(detail.score / 10).toFixed(1)}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              {detail.title}
            </h1>

            {(detail.authors.length > 0 || detail.artists.length > 0) && (
              <p className="text-sm text-gray-400">
                {detail.authors.length > 0 && `Author: ${detail.authors.join(', ')}`}
                {detail.authors.length > 0 && detail.artists.length > 0 && ' • '}
                {detail.artists.length > 0 && `Artist: ${detail.artists.join(', ')}`}
              </p>
            )}

            <p className="max-w-3xl text-sm leading-relaxed text-gray-300 whitespace-pre-line">
              {detail.description}
            </p>

            <div className="flex flex-wrap gap-1.5">
              {detail.genres.map((g) => (
                <Link
                  key={g}
                  href={`/browse?genres=${encodeURIComponent(g)}`}
                  className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-gray-300 transition hover:bg-white/10"
                >
                  {g}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {primaryReadId && (
                <Link
                  href={`/read/${detail.id}/${primaryReadId}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  <BookOpen className="h-4 w-4" />
                  {lastReadChapterId ? 'Continue Reading' : 'Start Reading'}
                </Link>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(BOOKMARK_LABELS) as BookmarkStatus[]).map((st) => {
                  const active = bookmarkStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleBookmark(st)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-500/20 text-indigo-300'
                          : 'border-white/10 bg-white/5 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      {active ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      {BOOKMARK_LABELS[st]}
                    </button>
                  );
                })}
              </div>

              {detail.externalLinks?.anilist &&
                detail.externalLinks.anilist.startsWith('https://') && (
                  <a
                    href={detail.externalLinks.anilist}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-white"
                  >
                    AniList <ExternalLink className="h-3 w-3" />
                  </a>
                )}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white">
            Chapters ({chapters.length})
          </h2>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                placeholder="Filter chapter..."
                className="rounded-xl border border-white/10 bg-[#131722] py-1.5 pl-8 pr-3 text-sm text-white placeholder-gray-500 outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#131722] px-3 py-1.5 text-sm text-gray-300 hover:bg-white/10"
            >
              <ArrowUpDown className="h-4 w-4" />
              {order === 'desc' ? 'Newest First' : 'Oldest First'}
            </button>
          </div>
        </div>

        {filteredChapters.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#131722] p-8 text-center text-sm text-gray-400">
            No readable English chapters available for this title.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredChapters.map((ch) => {
              const isLastRead = ch.id === lastReadChapterId;
              return (
                <Link
                  key={ch.id}
                  href={`/read/${detail.id}/${ch.id}`}
                  className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
                    isLastRead
                      ? 'border-indigo-500/50 bg-indigo-500/10'
                      : 'border-white/5 bg-[#131722] hover:border-indigo-500/40 hover:bg-[#1b2130]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-100 truncate">
                      Chapter {ch.chapter ?? '?'}
                      {ch.title ? ` — ${ch.title}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400 truncate">
                      {ch.scanlationGroup ?? 'Unknown Group'} •{' '}
                      {new Date(ch.publishedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="ml-3 shrink-0 text-xs text-gray-500">
                    {ch.pagesCount}p
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
