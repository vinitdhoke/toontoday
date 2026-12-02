'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Sparkles,
  Star,
} from 'lucide-react';
import type { DiscoverResponse, ReadingHistoryEntry, TitleSummary } from '@toontoday/shared';
import { api } from '@/lib/api';
import { TitleCard } from '@/components/TitleCard';
import { Loader } from '@/components/Loader';
import { useAuth } from '@/components/AuthProvider';

const QUICK_FILTERS = [
  { label: 'All Titles', href: '/browse' },
  { label: 'Manhwa (KR)', href: '/browse?format=manhwa' },
  { label: 'Manga (JP)', href: '/browse?format=manga' },
  { label: 'Manhua (CN)', href: '/browse?format=manhua' },
  { label: 'Top Rated', href: '/browse?sort=rating' },
  { label: 'Latest Updates', href: '/browse?sort=latestUploadedChapter' },
];

export default function HomePage() {
  const { user } = useAuth();
  const [data, setData] = useState<DiscoverResponse | null>(null);
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    api
      .getDiscover()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load catalog'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!data?.featured?.length || data.featured.length <= 1 || heroPaused) return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % data.featured.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [data?.featured?.length, heroPaused]);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    api
      .getHistory()
      .then((res) => setHistory(res.items.slice(0, 6)))
      .catch(() => setHistory([]));
  }, [user]);

  if (loading) {
    return (
      <div className="space-y-10">
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-white/[0.06] bg-[#111520]/80">
          <Loader size="lg" label="Loading catalog..." />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] rounded-2xl bg-[#111520]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center">
        <p className="text-lg font-semibold text-red-300">Unable to load toontoday catalog</p>
        <p className="mt-1 text-sm text-red-200/70">{error}</p>
        <p className="mt-3 text-xs text-gray-400">
          Make sure the backend API service is running on port 4000.
        </p>
      </div>
    );
  }

  const featured = data.featured;
  const activeHero = featured[heroIndex] ?? featured[0];

  return (
    <div className="space-y-12">
      {activeHero && (
        <section
          className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#111520] shadow-2xl"
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
        >
          <div className="relative h-[380px] sm:h-[420px] w-full">
            {featured.map((item, idx) => {
              const isActive = idx === heroIndex;
              const imgSrc = item.bannerUrl || item.coverUrl;
              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  {imgSrc && (
                    <img
                      src={imgSrc}
                      alt={item.title}
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      loading={idx === 0 ? undefined : 'lazy'}
                      className="absolute inset-0 h-full w-full object-cover opacity-40 scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#090b10] via-[#090b10]/90 to-[#090b10]/35" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090b10] via-transparent to-transparent" />

                  <div className="relative z-10 flex h-full items-center gap-8 p-6 sm:p-10 lg:p-12">
                    {item.coverUrl && (
                      <Link
                        href={`/title/${item.id}`}
                        className="hidden shrink-0 sm:block group"
                      >
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          fetchPriority={idx === 0 ? 'high' : 'low'}
                          loading={idx === 0 ? undefined : 'lazy'}
                          className="h-72 w-48 rounded-2xl object-cover shadow-2xl ring-1 ring-white/20 transition duration-300 group-hover:scale-[1.03]"
                        />
                      </Link>
                    )}

                    <div className="max-w-2xl space-y-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-indigo-300 backdrop-blur-sm">
                          Featured {item.format}
                        </span>
                        {item.status && item.status !== 'unknown' && (
                          <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-medium capitalize text-gray-200 backdrop-blur-sm">
                            {item.status}
                          </span>
                        )}
                        {item.score ? (
                          <span className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/25">
                            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                            {(item.score / 10).toFixed(1)}
                          </span>
                        ) : null}
                      </div>

                      <h1 className="line-clamp-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                        {item.title}
                      </h1>

                      <p className="line-clamp-3 text-sm leading-relaxed text-gray-300 sm:text-[15px]">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {item.genres.slice(0, 4).map((g) => (
                          <Link
                            key={g}
                            href={`/browse?genres=${encodeURIComponent(g)}`}
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-gray-200 transition hover:bg-white/15"
                          >
                            {g}
                          </Link>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Link
                          href={`/title/${item.id}`}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
                        >
                          <BookOpen className="h-4 w-4" />
                          Read Now
                        </Link>
                        <Link
                          href={`/title/${item.id}`}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-gray-100 backdrop-blur-sm transition hover:bg-white/15"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {featured.length > 1 && (
            <div className="absolute bottom-5 right-6 z-20 flex items-center gap-2">
              <div className="mr-2 flex items-center gap-1.5">
                {featured.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Show slide ${idx + 1}`}
                    onClick={() => setHeroIndex(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === heroIndex
                        ? 'w-6 bg-indigo-400'
                        : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Previous featured"
                onClick={() =>
                  setHeroIndex((i) => (i - 1 + featured.length) % featured.length)
                }
                className="rounded-xl border border-white/10 bg-black/50 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next featured"
                onClick={() => setHeroIndex((i) => (i + 1) % featured.length)}
                className="rounded-xl border border-white/10 bg-black/50 p-2 text-white backdrop-blur-md transition hover:bg-black/80"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Quick Filter Bar */}
      <section className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="flex shrink-0 items-center gap-1.5 pr-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
          <Compass className="h-3.5 w-3.5 text-indigo-400" />
          Explore
        </span>
        {QUICK_FILTERS.map((f) => (
          <Link
            key={f.label}
            href={f.href}
            className="shrink-0 rounded-xl border border-white/[0.07] bg-[#111520] px-3.5 py-1.5 text-xs font-semibold text-gray-300 transition hover:border-indigo-500/40 hover:bg-[#181d2c] hover:text-white"
          >
            {f.label}
          </Link>
        ))}
      </section>

      {history.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
                <Clock className="h-4 w-4" />
              </span>
              Continue Reading
            </h2>
            <Link href="/library" className="text-sm font-medium text-indigo-400 hover:text-indigo-300">
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {history.map((entry) => (
              <Link
                key={entry.id}
                href={`/read/${entry.titleId}/${entry.chapterId}`}
                className="group overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111520] transition hover:-translate-y-1 hover:border-indigo-500/40"
              >
                <div className="relative aspect-[3/4] bg-[#181d2c]">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3">
                    <p className="text-xs font-semibold text-indigo-300">
                      Ch. {entry.chapterNumber ?? '?'}
                    </p>
                  </div>
                </div>
                <div className="p-3">
                  <p className="line-clamp-1 text-sm font-semibold text-gray-100">
                    {entry.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ShelfSection
        title="Trending Manhwa"
        accent="bg-emerald-500/15 text-emerald-400 ring-emerald-500/30"
        icon={<Flame className="h-4 w-4" />}
        href="/browse?format=manhwa"
        items={data.trendingManhwa}
      />

      <ShelfSection
        title="Popular Manga"
        accent="bg-indigo-500/15 text-indigo-400 ring-indigo-500/30"
        icon={<Sparkles className="h-4 w-4" />}
        href="/browse?format=manga"
        items={data.popularManga}
      />

      <ShelfSection
        title="Recently Updated"
        accent="bg-amber-500/15 text-amber-400 ring-amber-500/30"
        icon={<Clock className="h-4 w-4" />}
        href="/browse?sort=latestUploadedChapter"
        items={data.recentlyUpdated}
      />
    </div>
  );
}

function ShelfSection({
  title,
  accent,
  icon,
  href,
  items,
}: {
  title: string;
  accent: string;
  icon: React.ReactNode;
  href: string;
  items: TitleSummary[];
}) {
  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white">
          <span className={`flex h-8 w-8 items-center justify-center rounded-xl ring-1 ${accent}`}>
            {icon}
          </span>
          {title}
        </h2>
        <Link
          href={href}
          className="rounded-xl border border-white/[0.07] bg-[#111520] px-3.5 py-1.5 text-xs font-semibold text-gray-300 transition hover:border-indigo-500/40 hover:text-white"
        >
          Explore all →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => (
          <TitleCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
