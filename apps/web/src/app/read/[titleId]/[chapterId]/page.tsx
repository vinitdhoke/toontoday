'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Settings,
  X,
} from 'lucide-react';
import type {
  ChapterPagesResponse,
  ReadingDirection,
  ReadingMode,
} from '@toontoday/shared';
import { api } from '@/lib/api';
import { Loader } from '@/components/Loader';
import { useAuth } from '@/components/AuthProvider';

type FitMode = 'width' | 'height' | 'original';

export default function ReaderPage({
  params,
}: {
  params: Promise<{ titleId: string; chapterId: string }>;
}) {
  const { titleId, chapterId } = use(params);
  const router = useRouter();
  const { user } = useAuth();

  const [data, setData] = useState<ChapterPagesResponse | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<ReadingMode>('vertical');
  const [direction, setDirection] = useState<ReadingDirection>('ltr');
  const [fit, setFit] = useState<FitMode>('width');
  const [currentPage, setCurrentPage] = useState(0);
  const [hudVisible, setHudVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setLoading(true);
    setCurrentPage(0);
    setFailedUrls({});

    Promise.all([
      api.getChapterPages(chapterId),
      api.getTitle(titleId).catch(() => null),
    ])
      .then(([pagesRes, titleRes]) => {
        setData(pagesRes);
        if (titleRes?.coverUrl) setCoverUrl(titleRes.coverUrl);

        // Apply saved preferences or smart format defaults
        const savedMode = localStorage.getItem('toontoday_mode') as ReadingMode | null;
        const savedDir = localStorage.getItem('toontoday_dir') as ReadingDirection | null;
        const savedFit = localStorage.getItem('toontoday_fit') as FitMode | null;

        if (savedMode) {
          setMode(savedMode);
        } else {
          setMode(pagesRes.title.format === 'manga' ? 'single' : 'vertical');
        }

        if (savedDir) {
          setDirection(savedDir);
        } else {
          setDirection(pagesRes.title.format === 'manga' ? 'rtl' : 'ltr');
        }

        if (savedFit) setFit(savedFit);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load chapter'))
      .finally(() => setLoading(false));
  }, [chapterId, titleId]);

  // Preload upcoming pages
  useEffect(() => {
    if (!data) return;
    const upcoming = data.pages.slice(currentPage + 1, currentPage + 4);
    for (const p of upcoming) {
      const img = new Image();
      img.src = p.url;
    }
  }, [data, currentPage]);

  // Save reading history (debounced)
  useEffect(() => {
    if (!user || !data) return;
    const timer = setTimeout(() => {
      api
        .saveHistory({
          titleId,
          chapterId,
          chapterNumber: data.chapter.chapter,
          pageIndex: currentPage,
          totalPages: data.pages.length,
          title: data.title.title,
          coverUrl,
          format: data.title.format,
        })
        .catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [user, data, titleId, chapterId, currentPage, coverUrl]);

  const step = mode === 'double' ? 2 : 1;

  const goNext = useCallback(() => {
    if (!data) return;
    if (mode === 'vertical') {
      if (data.nextChapterId) router.push(`/read/${titleId}/${data.nextChapterId}`);
      return;
    }
    if (currentPage + step < data.pages.length) {
      setCurrentPage((p) => p + step);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (data.nextChapterId) {
      router.push(`/read/${titleId}/${data.nextChapterId}`);
    }
  }, [data, mode, currentPage, step, router, titleId]);

  const goPrev = useCallback(() => {
    if (!data) return;
    if (mode === 'vertical') {
      if (data.prevChapterId) router.push(`/read/${titleId}/${data.prevChapterId}`);
      return;
    }
    if (currentPage - step >= 0) {
      setCurrentPage((p) => Math.max(0, p - step));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (data.prevChapterId) {
      router.push(`/read/${titleId}/${data.prevChapterId}`);
    }
  }, [data, mode, currentPage, step, router, titleId]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        setHudVisible((v) => !v);
      } else if (mode !== 'vertical') {
        if (e.key === 'ArrowRight') {
          direction === 'rtl' ? goPrev() : goNext();
        } else if (e.key === 'ArrowLeft') {
          direction === 'rtl' ? goNext() : goPrev();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, direction, goNext, goPrev, toggleFullscreen]);

  const updateMode = (m: ReadingMode) => {
    setMode(m);
    localStorage.setItem('toontoday_mode', m);
  };

  const updateDirection = (d: ReadingDirection) => {
    setDirection(d);
    localStorage.setItem('toontoday_dir', d);
  };

  const updateFit = (f: FitMode) => {
    setFit(f);
    localStorage.setItem('toontoday_fit', f);
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader size="lg" label="Loading chapter..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center">
        <p className="text-lg font-semibold text-red-300">Failed to load chapter</p>
        <p className="mt-1 text-sm text-red-200/70">{error}</p>
        <Link
          href={`/title/${titleId}`}
          className="mt-4 inline-block rounded-xl bg-white/10 px-4 py-2 text-sm text-white"
        >
          Back to Title
        </Link>
      </div>
    );
  }

  const fitClass =
    fit === 'width'
      ? 'w-full max-w-3xl h-auto'
      : fit === 'height'
        ? 'h-[calc(100vh-110px)] w-auto max-w-full object-contain'
        : 'max-w-none h-auto';

  const visiblePages =
    mode === 'vertical'
      ? data.pages
      : mode === 'double'
        ? data.pages.slice(currentPage, currentPage + 2)
        : data.pages.slice(currentPage, currentPage + 1);

  return (
    <div className="relative min-h-screen -mx-4 -my-6 sm:-mx-6 bg-[#06070a]">
      {/* Top HUD */}
      {hudVisible && (
        <div className="sticky top-16 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0b0d12]/90 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/title/${titleId}`}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-medium text-gray-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {data.title.title}
              </p>
              <p className="text-xs text-gray-400">
                Chapter {data.chapter.chapter ?? '?'}
                {data.chapter.title ? ` — ${data.chapter.title}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!data.prevChapterId}
              onClick={() =>
                data.prevChapterId && router.push(`/read/${titleId}/${data.prevChapterId}`)
              }
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-35 hover:bg-white/10"
            >
              Prev Ch
            </button>
            <button
              type="button"
              disabled={!data.nextChapterId}
              onClick={() =>
                data.nextChapterId && router.push(`/read/${titleId}/${data.nextChapterId}`)
              }
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-35 hover:bg-white/10"
            >
              Next Ch
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen((s) => !s)}
              title="Reader Settings"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-gray-200 hover:bg-white/10"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Toggle Fullscreen (F)"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-gray-200 hover:bg-white/10"
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Settings Drawer */}
      {settingsOpen && (
        <div className="fixed right-4 top-32 z-40 w-72 rounded-2xl border border-white/10 bg-[#131722] p-4 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-sm font-bold text-white">Reader Settings</h3>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-gray-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-4 text-xs">
            <div>
              <p className="mb-1.5 font-medium text-gray-400">Reading Mode</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['vertical', 'single', 'double'] as ReadingMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateMode(m)}
                    className={`rounded-lg py-1.5 font-medium capitalize ${
                      mode === m
                        ? 'bg-indigo-500 text-white'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {mode !== 'vertical' && (
              <div>
                <p className="mb-1.5 font-medium text-gray-400">Direction</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['ltr', 'rtl'] as ReadingDirection[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateDirection(d)}
                      className={`rounded-lg py-1.5 font-medium uppercase ${
                        direction === d
                          ? 'bg-indigo-500 text-white'
                          : 'bg-white/5 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      {d === 'ltr' ? 'Left → Right' : 'Right → Left'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-1.5 font-medium text-gray-400">Image Fit</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['width', 'height', 'original'] as FitMode[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => updateFit(f)}
                    className={`rounded-lg py-1.5 font-medium capitalize ${
                      fit === f
                        ? 'bg-indigo-500 text-white'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reader Canvas */}
      <div
        className={`flex flex-col items-center py-4 ${
          mode === 'vertical' ? 'gap-0' : 'min-h-[80vh] justify-center'
        }`}
        onClick={() => {
          if (mode === 'vertical') setHudVisible((v) => !v);
        }}
      >
        {mode === 'vertical' ? (
          visiblePages.map((p) => (
            <img
              key={p.index}
              src={failedUrls[p.index] && p.fallbackUrl ? p.fallbackUrl : p.url}
              alt={`Page ${p.index + 1}`}
              loading={p.index < 3 ? undefined : 'lazy'}
              fetchPriority={p.index === 0 ? 'high' : undefined}
              onError={() => {
                if (p.fallbackUrl && !failedUrls[p.index]) {
                  setFailedUrls((prev) => ({ ...prev, [p.index]: true }));
                }
              }}
              className={`${fitClass} select-none`}
            />
          ))
        ) : (
          <div className="relative flex w-full items-center justify-center px-4">
            <button
              type="button"
              aria-label="Previous page"
              onClick={direction === 'rtl' ? goNext : goPrev}
              className="fixed left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white backdrop-blur-sm hover:bg-black/90"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div
              className={`flex items-center justify-center gap-2 ${
                direction === 'rtl' ? 'flex-row-reverse' : 'flex-row'
              }`}
              onClick={() => setHudVisible((v) => !v)}
            >
              {visiblePages.map((p) => (
                <img
                  key={p.index}
                  src={failedUrls[p.index] && p.fallbackUrl ? p.fallbackUrl : p.url}
                  alt={`Page ${p.index + 1}`}
                  fetchPriority="high"
                  onError={() => {
                    if (p.fallbackUrl && !failedUrls[p.index]) {
                      setFailedUrls((prev) => ({ ...prev, [p.index]: true }));
                    }
                  }}
                  className={`${fitClass} select-none rounded-md shadow-2xl`}
                />
              ))}
            </div>

            <button
              type="button"
              aria-label="Next page"
              onClick={direction === 'rtl' ? goPrev : goNext}
              className="fixed right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white backdrop-blur-sm hover:bg-black/90"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Chapter & Page Navigation */}
      {hudVisible && (
        <div className="sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#090b10]/95 px-4 py-2.5 backdrop-blur-md">
          {mode !== 'vertical' ? (
            <div className="flex flex-1 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={goPrev}
                disabled={currentPage === 0 && !data.prevChapterId}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev Page
              </button>

              <span className="shrink-0 text-xs font-medium text-gray-300">
                {currentPage + 1} / {data.pages.length}
              </span>

              <input
                type="range"
                min={0}
                max={Math.max(0, data.pages.length - 1)}
                value={currentPage}
                onChange={(e) => setCurrentPage(Number(e.target.value))}
                className="hidden flex-1 max-w-sm sm:block"
              />

              <button
                type="button"
                onClick={goNext}
                disabled={currentPage + step >= data.pages.length && !data.nextChapterId}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-35"
              >
                Next Page
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-gray-400">
              {data.pages.length} pages · Click anywhere to toggle HUD
            </span>
          )}

          <div className="flex items-center gap-2">
            {data.prevChapterId && (
              <Link
                href={`/read/${titleId}/${data.prevChapterId}`}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-gray-200 transition hover:bg-white/15"
              >
                ← Prev Chapter
              </Link>
            )}
            {data.nextChapterId ? (
              <Link
                href={`/read/${titleId}/${data.nextChapterId}`}
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-110"
              >
                Next Chapter →
              </Link>
            ) : (
              <Link
                href={`/title/${titleId}`}
                className="rounded-xl bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
              >
                Back to Title
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
