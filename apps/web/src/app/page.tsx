'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Flame, Sparkles, Clock, BookOpen } from 'lucide-react';
import type { DiscoverResponse, ReadingHistoryEntry, TitleSummary } from '@toontoday/shared';
import { api } from '@/lib/api';
import { TitleCard } from '@/components/TitleCard';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user } = useAuth();
  const [data, setData] = useState<DiscoverResponse | null>(null);
  const [history, setHistory] = useState<ReadingHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    api
      .getDiscover()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load catalog'))
      .finally(() => setLoading(false));
  }, []);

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
      <div className="space-y-10 animate-pulse">
        <div className="h-[340px] w-full rounded-2xl bg-[#131722]" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] rounded-xl bg-[#131722]" />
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
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131722]">
          <div className="relative h-[340px] sm:h-[380px] w-full">
            {featured.map((item, idx) => {
              const isActive = idx === heroIndex;
              const imgSrc = item.bannerUrl || item.coverUrl;
              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  {imgSrc && (
                    <img
                      src={imgSrc}
                      alt={item.title}
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      loading={idx === 0 ? undefined : 'lazy'}
                      className="h-full w-full object-cover opacity-35 blur-[2px] scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d12] via-[#0b0d12]/85 to-transparent" />

                  <div className="relative z-10 flex h-full items-center gap-6 p-6 sm:p-10">
                    {item.coverUrl && (
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        fetchPriority={idx === 0 ? 'high' : 'low'}
                        loading={idx === 0 ? undefined : 'lazy'}
                        className="hidden h-64 w-44 shrink-0 rounded-xl object-cover shadow-2xl ring-1 ring-white/15 sm:block"
                      />
                    )}

                    <div className="max-w-xl space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-xs font-bold uppercase text-indigo-300 border border-indigo-500/30">
                          Featured {item.format}
                        </span>
                        {item.score ? (
                          <span className="text-xs font-semibold text-amber-300">
                            ★ {(item.score / 10).toFixed(1)}
                          </span>
                        ) : null}
                      </div>

                      <h1 className="line-clamp-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                        {item.title}
                      </h1>

                      <p className="line-clamp-3 text-sm text-gray-300">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {item.genres.slice(0, 4).map((g) => (
                          <span
                            key={g}
                            className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-gray-300"
                          >
                            {g}
                          </span>
                        ))}
                      </div>

                      <div className="pt-2">
                        <Link
                          href={`/title/${item.id}`}
                          className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
                        >
                          <BookOpen className="h-4 w-4" />
                          Read Now
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {featured.length > 1 && (
            <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous featured"
                onClick={() =>
                  setHeroIndex((i) => (i - 1 + featured.length) % featured.length)
                }
                className="rounded-lg border border-white/10 bg-black/50 p-1.5 text-white backdrop-blur-sm hover:bg-black/80"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next featured"
                onClick={() => setHeroIndex((i) => (i + 1) % featured.length)}
                className="rounded-lg border border-white/10 bg-black/50 p-1.5 text-white backdrop-blur-sm hover:bg-black/80"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <Clock className="h-5 w-5 text-indigo-400" />
              Continue Reading
            </h2>
            <Link href="/library" className="text-sm text-indigo-400 hover:text-indigo-300">
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {history.map((entry) => (
              <Link
                key={entry.id}
                href={`/read/${entry.titleId}/${entry.chapterId}`}
                className="group overflow-hidden rounded-xl border border-white/5 bg-[#131722] transition hover:border-indigo-500/40"
              >
                <div className="relative aspect-[3/4] bg-[#1b2130]">
                  {entry.coverUrl && (
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5">
                    <p className="text-xs font-semibold text-indigo-300">
                      Ch. {entry.chapterNumber ?? '?'}
                    </p>
                  </div>
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-1 text-sm font-medium text-gray-100">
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
        icon={<Flame className="h-5 w-5 text-emerald-400" />}
        href="/browse?format=manhwa"
        items={data.trendingManhwa}
      />

      <ShelfSection
        title="Popular Manga"
        icon={<Sparkles className="h-5 w-5 text-indigo-400" />}
        href="/browse?format=manga"
        items={data.popularManga}
      />

      <ShelfSection
        title="Recently Updated"
        icon={<Clock className="h-5 w-5 text-amber-400" />}
        href="/browse?sort=latestUploadedChapter"
        items={data.recentlyUpdated}
      />
    </div>
  );
}

function ShelfSection({
  title,
  icon,
  href,
  items,
}: {
  title: string;
  icon: React.ReactNode;
  href: string;
  items: TitleSummary[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-bold text-white">
          {icon}
          {title}
        </h2>
        <Link href={href} className="text-sm font-medium text-indigo-400 hover:text-indigo-300">
          See more →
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
