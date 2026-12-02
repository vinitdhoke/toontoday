'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Filter, Search } from 'lucide-react';
import type { ContentFormat, PublicationStatus, TitleSummary } from '@toontoday/shared';
import { api } from '@/lib/api';
import { Loader } from '@/components/Loader';
import { TitleCard } from '@/components/TitleCard';

const GENRES = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
];

function BrowseContent() {
  const router = useRouter();
  const sp = useSearchParams();

  const [q, setQ] = useState(sp.get('q') ?? '');
  const [format, setFormat] = useState<ContentFormat | 'all'>(
    (sp.get('format') as ContentFormat) || 'all'
  );
  const [status, setStatus] = useState<PublicationStatus | 'all'>(
    (sp.get('status') as PublicationStatus) || 'all'
  );
  const [sort, setSort] = useState(sp.get('sort') || 'followedCount');
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    sp.get('genres')?.split(',').filter(Boolean) ?? []
  );
  const [page, setPage] = useState(Number(sp.get('page') || 1));

  const [items, setItems] = useState<TitleSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(sp.get('q') ?? '');
    setFormat((sp.get('format') as ContentFormat) || 'all');
    setStatus((sp.get('status') as PublicationStatus) || 'all');
    setSort(sp.get('sort') || 'followedCount');
    setSelectedGenres(sp.get('genres')?.split(',').filter(Boolean) ?? []);
    setPage(Number(sp.get('page') || 1));
  }, [sp]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .search({
        q: q || undefined,
        format: format === 'all' ? undefined : format,
        status: status === 'all' ? undefined : status,
        genres: selectedGenres.length ? selectedGenres : undefined,
        sort,
        page,
        limit: 24,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setHasMore(res.hasMore);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, format, status, selectedGenres, sort, page]);

  const updateUrl = (overrides: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = {
      q: q || undefined,
      format: format === 'all' ? undefined : format,
      status: status === 'all' ? undefined : status,
      sort,
      genres: selectedGenres.length ? selectedGenres.join(',') : undefined,
      page: '1',
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) next.set(k, v);
    }
    router.push(`/browse?${next.toString()}`);
  };

  const toggleGenre = (genre: string) => {
    const exists = selectedGenres.includes(genre);
    const next = exists
      ? selectedGenres.filter((g) => g !== genre)
      : [...selectedGenres, genre];
    updateUrl({ genres: next.length ? next.join(',') : undefined });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#131722] p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') updateUrl({ q: q || undefined });
              }}
              placeholder="Filter by title..."
              className="w-full rounded-xl border border-white/10 bg-[#0b0d12] py-2 pl-9 pr-4 text-sm text-white placeholder-gray-500 outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={format}
            onChange={(e) =>
              updateUrl({ format: e.target.value === 'all' ? undefined : e.target.value })
            }
            className="rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
          >
            <option value="all">All Formats</option>
            <option value="manhwa">Manhwa (KR)</option>
            <option value="manga">Manga (JP)</option>
            <option value="manhua">Manhua (CN)</option>
          </select>

          <select
            value={status}
            onChange={(e) =>
              updateUrl({ status: e.target.value === 'all' ? undefined : e.target.value })
            }
            className="rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
          >
            <option value="all">All Status</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
            <option value="hiatus">Hiatus</option>
          </select>

          <select
            value={sort}
            onChange={(e) => updateUrl({ sort: e.target.value })}
            className="rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
          >
            <option value="followedCount">Most Popular</option>
            <option value="latestUploadedChapter">Latest Updates</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-medium text-gray-400 mr-1">
            <Filter className="h-3.5 w-3.5" /> Genres:
          </span>
          {GENRES.map((genre) => {
            const active = selectedGenres.includes(genre);
            return (
              <button
                key={genre}
                type="button"
                onClick={() => toggleGenre(genre)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-gray-400">
        {loading ? (
          <Loader size="sm" label="Searching..." showLabel />
        ) : (
          <span>{`${total.toLocaleString()} titles found`}</span>
        )}
        <span>Page {page}</span>
      </div>

      {loading ? (
        <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-white/[0.06] bg-[#131722]/60">
          <Loader size="lg" label="Loading titles..." />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#131722] p-12 text-center text-gray-400">
          No titles matched your filters. Try clearing some genres or search terms.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <TitleCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-3 pt-4">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => updateUrl({ page: String(page - 1) })}
          className="rounded-xl border border-white/10 bg-[#131722] px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-white/10"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!hasMore}
          onClick={() => updateUrl({ page: String(page + 1) })}
          className="rounded-xl border border-white/10 bg-[#131722] px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-white/10"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-white/[0.06] bg-[#131722]/60">
          <Loader size="lg" label="Loading browse..." />
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
