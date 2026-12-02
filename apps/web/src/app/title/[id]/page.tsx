'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Search,
  Star,
} from 'lucide-react';
import type {
  BookmarkStatus,
  ChapterSummary,
  TitleDetail,
} from '@toontoday/shared';
import { api } from '@/lib/api';
import { Loader } from '@/components/Loader';
import { useAuth } from '@/components/AuthProvider';

const BOOKMARK_LABELS: Record<BookmarkStatus, string> = {
  reading: 'Reading',
  plan_to_read: 'Plan to Read',
  completed: 'Completed',
  dropped: 'Dropped',
};

function cleanSynopsis(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [text](url) -> text
    .replace(/---+/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function TitleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, ensureSession } = useAuth();

  const [detail, setDetail] = useState<TitleDetail | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [language, setLanguage] = useState<string>('en');
  const [autoFallbackLang, setAutoFallbackLang] = useState(false);
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');
  const [chapterFilter, setChapterFilter] = useState('');
  const [expandedSynopsis, setExpandedSynopsis] = useState(false);
  const [showAllGenres, setShowAllGenres] = useState(false);
  const [bookmarkStatus, setBookmarkStatus] = useState<BookmarkStatus | null>(null);
  const [lastReadChapterId, setLastReadChapterId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getTitle(id),
      api.getChapters(id, { language, order, limit: 1500 }),
    ])
      .then(async ([t, c]) => {
        setDetail(t);
        if (c.chapters.length === 0 && language === 'en') {
          const allRes = await api.getChapters(id, {
            language: 'all',
            order,
            limit: 1500,
          });
          if (allRes.chapters.length > 0) {
            setAutoFallbackLang(true);
            setLanguage('all');
            setChapters(allRes.chapters);
            return;
          }
        }
        if (language === 'en') setAutoFallbackLang(false);
        setChapters(c.chapters);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load title'))
      .finally(() => setLoading(false));
  }, [id, order, language]);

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

  const handleBookmarkChange = async (value: string) => {
    if (!detail) return;
    await ensureSession();
    if (value === 'remove') {
      await api.removeBookmark(detail.id);
      setBookmarkStatus(null);
      return;
    }
    const status = value as BookmarkStatus;
    await api.saveBookmark({
      titleId: detail.id,
      status,
      title: detail.title,
      coverUrl: detail.coverUrl,
      format: detail.format,
    });
    setBookmarkStatus(status);
  };

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-3xl border border-white/[0.06] bg-[#111520]/80">
        <Loader size="lg" label="Loading title..." />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center">
        <p className="text-lg font-semibold text-red-300">Failed to load title</p>
        <p className="mt-1 text-sm text-red-200/70">{error}</p>
      </div>
    );
  }

  const readableChapters = chapters.filter((c) => c.pagesCount > 0 && !c.externalUrl);
  const firstReadable =
    order === 'asc'
      ? readableChapters[0]
      : readableChapters[readableChapters.length - 1];
  const primaryReadId = lastReadChapterId || firstReadable?.id;

  const synopsis = cleanSynopsis(detail.description);
  const isLongSynopsis = synopsis.length > 260;
  const visibleGenres = showAllGenres ? detail.genres : detail.genres.slice(0, 6);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#111520] shadow-2xl">
        {(detail.bannerUrl || detail.coverUrl) && (
          <div className="absolute inset-0 h-60 overflow-hidden">
            <img
              src={detail.bannerUrl || detail.coverUrl}
              alt=""
              className="h-full w-full object-cover opacity-25 blur-sm scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#090b10]/40 via-[#111520]/85 to-[#111520]" />
          </div>
        )}

        <div className="relative z-10 flex flex-col gap-7 p-6 sm:flex-row sm:p-8">
          <div className="w-44 shrink-0 self-center sm:w-48 sm:self-start">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-[#181d2c] shadow-2xl ring-1 ring-white/15">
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

          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
                {detail.format}
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-medium capitalize text-gray-200">
                {detail.status}
              </span>
              {detail.year && (
                <span className="rounded-lg bg-white/5 px-2.5 py-0.5 text-xs text-gray-300">
                  {detail.year}
                </span>
              )}
              {detail.score && (
                <span className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/25">
                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                  {(detail.score / 10).toFixed(1)}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {detail.title}
            </h1>

            {/* Compact Metadata Grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl border border-white/[0.06] bg-[#090b10]/50 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <span className="block text-gray-500">Author</span>
                <span className="font-medium text-gray-200 truncate block">
                  {detail.authors.length ? detail.authors.join(', ') : 'Unknown'}
                </span>
              </div>
              <div>
                <span className="block text-gray-500">Artist</span>
                <span className="font-medium text-gray-200 truncate block">
                  {detail.artists.length ? detail.artists.join(', ') : 'Same as author'}
                </span>
              </div>
              <div>
                <span className="block text-gray-500">Chapters</span>
                <span className="font-medium text-gray-200">
                  {chapters.length} ({language.toUpperCase()})
                </span>
              </div>
            </div>

            {/* Collapsible Synopsis */}
            <div>
              <p
                className={`max-w-3xl text-sm leading-relaxed text-gray-300 whitespace-pre-line ${
                  !expandedSynopsis && isLongSynopsis ? 'line-clamp-3' : ''
                }`}
              >
                {synopsis}
              </p>
              {isLongSynopsis && (
                <button
                  type="button"
                  onClick={() => setExpandedSynopsis((v) => !v)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  {expandedSynopsis ? (
                    <>
                      Show less <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Read more <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Genres */}
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleGenres.map((g) => (
                <Link
                  key={g}
                  href={`/browse?genres=${encodeURIComponent(g)}`}
                  className="rounded-lg border border-white/[0.06] bg-white/5 px-2.5 py-1 text-xs font-medium text-gray-300 transition hover:bg-white/15"
                >
                  {g}
                </Link>
              ))}
              {detail.genres.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllGenres((v) => !v)}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  {showAllGenres ? 'Less' : `+${detail.genres.length - 6} more`}
                </button>
              )}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {primaryReadId && (
                <Link
                  href={`/read/${detail.id}/${primaryReadId}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
                >
                  <BookOpen className="h-4 w-4" />
                  {lastReadChapterId ? 'Continue Reading' : 'Start Reading'}
                </Link>
              )}

              <div className="relative inline-flex items-center">
                <Bookmark className="pointer-events-none absolute left-3 h-4 w-4 text-indigo-400" />
                <select
                  aria-label="Library status"
                  value={bookmarkStatus ?? ''}
                  onChange={(e) => {
                    if (e.target.value) handleBookmarkChange(e.target.value);
                  }}
                  className="rounded-xl border border-white/10 bg-[#181d2c] py-2.5 pl-9 pr-4 text-sm font-medium text-gray-100 outline-none transition hover:border-indigo-500/40 focus:border-indigo-500"
                >
                  <option value="" disabled>
                    Add to Library
                  </option>
                  {(Object.keys(BOOKMARK_LABELS) as BookmarkStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {BOOKMARK_LABELS[st]}
                    </option>
                  ))}
                  {bookmarkStatus && <option value="remove">Remove from Library</option>}
                </select>
              </div>

              {detail.externalLinks?.anilist &&
                detail.externalLinks.anilist.startsWith('https://') && (
                  <a
                    href={detail.externalLinks.anilist}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-white"
                  >
                    AniList <ExternalLink className="h-3 w-3" />
                  </a>
                )}

              {detail.externalLinks?.mal &&
                detail.externalLinks.mal.startsWith('https://') && (
                  <a
                    href={detail.externalLinks.mal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-white"
                  >
                    MAL <ExternalLink className="h-3 w-3" />
                  </a>
                )}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-white">
            Chapters ({filteredChapters.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                placeholder="Filter chapter..."
                className="rounded-xl border border-white/10 bg-[#111520] py-1.5 pl-8 pr-3 text-sm text-white placeholder-gray-500 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="relative inline-flex items-center">
              <Globe className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-gray-400" />
              <select
                aria-label="Chapter language"
                value={language}
                onChange={(e) => {
                  setAutoFallbackLang(false);
                  setLanguage(e.target.value);
                }}
                className="rounded-xl border border-white/10 bg-[#111520] py-1.5 pl-8 pr-3 text-sm text-gray-200 outline-none focus:border-indigo-500"
              >
                <option value="en">English</option>
                <option value="all">All Languages</option>
                {detail.availableLanguages
                  .filter((l) => l && l !== 'en')
                  .slice(0, 15)
                  .map((l) => (
                    <option key={l} value={l}>
                      {l.toUpperCase()}
                    </option>
                  ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111520] px-3 py-1.5 text-sm text-gray-300 hover:bg-white/10"
            >
              <ArrowUpDown className="h-4 w-4" />
              {order === 'desc' ? 'Newest First' : 'Oldest First'}
            </button>
          </div>
        </div>

        {autoFallbackLang && language === 'all' && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            No hosted English chapters were found for this title — showing chapters in all available languages.
          </div>
        )}

        {filteredChapters.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111520] p-8 text-center text-sm text-gray-400 space-y-3">
            <p>
              No hosted readable chapters are available on MangaDex for this title
              {language !== 'all' ? ` in ${language.toUpperCase()}` : ''} (it may be
              hosted exclusively on an official publisher).
            </p>
            <div className="flex items-center justify-center gap-3">
              {language !== 'all' && (
                <button
                  type="button"
                  onClick={() => setLanguage('all')}
                  className="rounded-xl bg-indigo-500/20 px-4 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/30"
                >
                  Try All Languages
                </button>
              )}
              <Link
                href="/browse"
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-gray-200 hover:bg-white/10"
              >
                Browse Other Titles
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredChapters.map((ch) => {
              const isLastRead = ch.id === lastReadChapterId;
              return (
                <Link
                  key={ch.id}
                  href={`/read/${detail.id}/${ch.id}`}
                  className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
                    isLastRead
                      ? 'border-indigo-500/50 bg-indigo-500/10'
                      : 'border-white/5 bg-[#111520] hover:border-indigo-500/40 hover:bg-[#181d2c]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-100 truncate">
                      Chapter {ch.chapter ?? '?'}
                      {ch.title ? ` — ${ch.title}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400 truncate">
                      {ch.scanlationGroup ?? 'Unknown Group'} •{' '}
                      {ch.language.toUpperCase()} •{' '}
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
