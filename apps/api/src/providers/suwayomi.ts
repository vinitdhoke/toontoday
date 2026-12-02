import type {
  ChapterPage,
  ChapterPagesResponse,
  ChapterSummary,
  PublicationStatus,
  TitleDetail,
  TitleSummary,
} from '@toontoday/shared';
import { config } from '../config.js';
import { cached } from '../cache.js';

interface SuwayomiManga {
  id: number;
  title: string;
  thumbnailUrl?: string | null;
  description?: string | null;
  author?: string | null;
  artist?: string | null;
  genre?: string[];
  status?: string;
}

interface SuwayomiChapter {
  id: number;
  index: number;
  name: string;
  chapterNumber: number;
  uploadDate: number;
  scanlator?: string | null;
  pageCount: number;
}

export function isSuwayomiConfigured(): boolean {
  return Boolean(config.suwayomiUrl);
}

export function isSuwayomiTitleId(id: string): boolean {
  return /^suwayomi-\d+$/.test(id);
}

export function isSuwayomiChapterId(id: string): boolean {
  return /^suwayomi-ch-\d+-\d+$/.test(id);
}

function buildSuwayomiImageUrl(path: string): string {
  return `${config.publicApiUrl}/api/v1/suwayomi/image?path=${encodeURIComponent(path)}`;
}

function mapStatus(status?: string): PublicationStatus {
  switch (status?.toUpperCase()) {
    case 'ONGOING':
      return 'ongoing';
    case 'COMPLETED':
      return 'completed';
    case 'ON_HIATUS':
      return 'hiatus';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'unknown';
  }
}

async function suwayomiFetch<T>(path: string): Promise<T> {
  if (!config.suwayomiUrl) {
    throw new Error('SUWAYOMI_URL is not configured');
  }
  const res = await fetch(`${config.suwayomiUrl}${path}`, {
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Suwayomi API error ${res.status} on ${path}`);
  }
  return (await res.json()) as T;
}

export async function getSuwayomiLibrary(): Promise<TitleSummary[]> {
  if (!isSuwayomiConfigured()) return [];

  return cached('suwayomi:library', 1000 * 60 * 2, async () => {
    try {
      const items = await suwayomiFetch<SuwayomiManga[]>('/api/v1/category/0');
      return items.map((m) => ({
        id: `suwayomi-${m.id}`,
        title: m.title || 'Untitled',
        description: m.description || 'No synopsis available.',
        coverUrl: m.thumbnailUrl ? buildSuwayomiImageUrl(m.thumbnailUrl) : '',
        format: 'unknown',
        status: mapStatus(m.status),
        genres: m.genre ?? [],
        authors: m.author ? [m.author] : [],
      }));
    } catch {
      return [];
    }
  });
}

export async function getSuwayomiTitleDetail(prefixedId: string): Promise<TitleDetail> {
  const rawId = prefixedId.replace(/^suwayomi-/, '');
  const m = await suwayomiFetch<SuwayomiManga>(`/api/v1/manga/${rawId}/?onlineFetch=true`);

  return {
    id: prefixedId,
    title: m.title || 'Untitled',
    description: m.description || 'No synopsis available.',
    coverUrl: m.thumbnailUrl ? buildSuwayomiImageUrl(m.thumbnailUrl) : '',
    format: 'unknown',
    status: mapStatus(m.status),
    genres: m.genre ?? [],
    authors: m.author ? [m.author] : [],
    artists: m.artist ? [m.artist] : [],
    contentRating: 'safe',
    originalLanguage: 'en',
    availableLanguages: ['en'],
  };
}

export async function getSuwayomiChapters(
  prefixedId: string,
  order: 'asc' | 'desc' = 'desc'
): Promise<ChapterSummary[]> {
  const rawId = prefixedId.replace(/^suwayomi-/, '');
  const list = await suwayomiFetch<SuwayomiChapter[]>(
    `/api/v1/manga/${rawId}/chapters?onlineFetch=true`
  );

  const mapped: ChapterSummary[] = list.map((ch) => ({
    id: `suwayomi-ch-${rawId}-${ch.index}`,
    titleId: prefixedId,
    chapter: String(ch.chapterNumber ?? ch.index),
    volume: null,
    title: ch.name || null,
    language: 'en',
    pagesCount: ch.pageCount || 0,
    publishedAt: new Date(ch.uploadDate || Date.now()).toISOString(),
    scanlationGroup: ch.scanlator || 'Suwayomi',
  }));

  mapped.sort((a, b) => {
    const na = Number(a.chapter ?? 0);
    const nb = Number(b.chapter ?? 0);
    return order === 'asc' ? na - nb : nb - na;
  });

  return mapped;
}

export async function getSuwayomiChapterPages(
  prefixedChapterId: string
): Promise<ChapterPagesResponse> {
  const match = /^suwayomi-ch-(\d+)-(\d+)$/.exec(prefixedChapterId);
  if (!match) {
    throw new Error('Invalid Suwayomi chapter ID');
  }
  const [, rawMangaId, rawChapterIndex] = match;
  const chapterIndex = Number(rawChapterIndex);
  const prefixedTitleId = `suwayomi-${rawMangaId}`;

  const [detail, chapters, chapterMeta] = await Promise.all([
    getSuwayomiTitleDetail(prefixedTitleId),
    getSuwayomiChapters(prefixedTitleId, 'asc'),
    suwayomiFetch<SuwayomiChapter>(
      `/api/v1/manga/${rawMangaId}/chapter/${chapterIndex}`
    ),
  ]);

  const pageCount = Math.max(0, chapterMeta.pageCount || 0);
  const pages: ChapterPage[] = Array.from({ length: pageCount }, (_, i) => ({
    index: i,
    url: buildSuwayomiImageUrl(
      `/api/v1/manga/${rawMangaId}/chapter/${chapterIndex}/page/${i}`
    ),
  }));

  const idx = chapters.findIndex((c) => c.id === prefixedChapterId);
  return {
    chapter: {
      id: prefixedChapterId,
      titleId: prefixedTitleId,
      chapter: String(chapterMeta.chapterNumber ?? chapterIndex),
      volume: null,
      title: chapterMeta.name || null,
      language: 'en',
      pagesCount: pageCount,
      publishedAt: new Date(chapterMeta.uploadDate || Date.now()).toISOString(),
      scanlationGroup: chapterMeta.scanlator || 'Suwayomi',
    },
    title: {
      id: prefixedTitleId,
      title: detail.title,
      format: detail.format,
    },
    pages,
    prevChapterId: idx > 0 ? chapters[idx - 1].id : null,
    nextChapterId: idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1].id : null,
  };
}
