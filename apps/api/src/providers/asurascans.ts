import type {
  ChapterPage,
  ChapterPagesResponse,
  ChapterSummary,
  ContentFormat,
  PublicationStatus,
  TitleDetail,
  TitleSummary,
} from '@toontoday/shared';
import { cached } from '../cache.js';
import { config } from '../config.js';
import { buildProxyUrl } from './mangadex.js';

const ASURA_API = 'https://api.asurascans.com/api';

export function isAsuraTitleId(id: string): boolean {
  return id.startsWith('asura:');
}

export function isAsuraChapterId(id: string): boolean {
  return id.startsWith('asura-ch:');
}

function stripHtml(html?: string): string {
  if (!html) return 'No synopsis available.';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || 'No synopsis available.';
}

function mapAsuraStatus(status?: string): PublicationStatus {
  const s = (status || '').toLowerCase();
  if (s.includes('ongoing')) return 'ongoing';
  if (s.includes('complete')) return 'completed';
  if (s.includes('hiatus')) return 'hiatus';
  if (s.includes('drop') || s.includes('cancel')) return 'cancelled';
  return 'unknown';
}

function mapAsuraFormat(type?: string): ContentFormat {
  const t = (type || '').toLowerCase();
  if (t.includes('manga')) return 'manga';
  if (t.includes('manhua')) return 'manhua';
  return 'manhwa';
}

async function fetchAsuraJson<T>(path: string): Promise<T> {
  const res = await fetch(`${ASURA_API}${path}`, {
    signal: AbortSignal.timeout(10_000),
    headers: {
      'User-Agent': config.userAgent,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Asura API error: ${res.status}`);
  }
  return (await res.json()) as T;
}

interface AsuraSeriesRaw {
  id?: number | string;
  slug?: string;
  title?: string;
  name?: string;
  description?: string;
  synopsis?: string;
  cover?: string;
  cover_url?: string;
  thumbnail?: string;
  status?: string;
  type?: string;
  author?: string;
  artist?: string;
  rating?: number | string;
  genres?: Array<string | { name?: string }>;
  latest_chapter?: string | number;
  updated_at?: string;
}

interface AsuraChapterRaw {
  id?: number | string;
  slug?: string;
  number?: number | string;
  chapter_number?: number | string;
  title?: string;
  name?: string;
  created_at?: string;
  published_at?: string;
  pages?: Array<string | { url?: string; image?: string; src?: string }>;
}

function normalizeAsuraSummary(raw: AsuraSeriesRaw): TitleSummary {
  const slug = String(raw.slug ?? raw.id ?? '');
  const rawCover = raw.cover_url || raw.cover || raw.thumbnail || '';
  const coverUrl = rawCover ? buildProxyUrl(rawCover) : '';
  const genres = (raw.genres ?? [])
    .map((g) => (typeof g === 'string' ? g : g.name || ''))
    .filter(Boolean);

  return {
    id: `asura:${slug}`,
    title: raw.title || raw.name || 'Untitled',
    description: stripHtml(raw.description || raw.synopsis),
    coverUrl,
    format: mapAsuraFormat(raw.type),
    status: mapAsuraStatus(raw.status),
    genres,
    authors: raw.author ? [raw.author] : [],
    score: raw.rating ? Number(raw.rating) * 10 : undefined,
    latestChapter: raw.latest_chapter != null ? String(raw.latest_chapter) : undefined,
    updatedAt: raw.updated_at,
  };
}

export async function searchAsuraSeries(params: {
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: TitleSummary[]; total: number }> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 12;
  const key = `asura:search:${params.q ?? ''}:${page}:${limit}`;
  return cached(key, 1000 * 60 * 5, async () => {
    const sp = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (params.q) sp.set('q', params.q);
    const data = await fetchAsuraJson<{ data?: AsuraSeriesRaw[]; items?: AsuraSeriesRaw[]; total?: number }>(
      `/series?${sp.toString()}`
    );
    const list = data.data ?? data.items ?? [];
    return {
      items: list.map(normalizeAsuraSummary),
      total: data.total ?? list.length,
    };
  });
}

export async function getAsuraDetail(id: string): Promise<TitleDetail> {
  const slug = id.replace(/^asura:/, '');
  return cached(`asura:detail:${slug}`, 1000 * 60 * 15, async () => {
    const data = await fetchAsuraJson<{ series?: AsuraSeriesRaw; data?: AsuraSeriesRaw } & AsuraSeriesRaw>(
      `/series/${encodeURIComponent(slug)}`
    );
    const raw = data.series ?? data.data ?? data;
    const summary = normalizeAsuraSummary(raw);
    return {
      ...summary,
      artists: raw.artist ? [raw.artist] : [],
      contentRating: 'safe',
      originalLanguage: 'ko',
      availableLanguages: ['en'],
    };
  });
}

export async function getAsuraChapters(
  id: string,
  order: 'asc' | 'desc' = 'desc'
): Promise<ChapterSummary[]> {
  const slug = id.replace(/^asura:/, '');
  return cached(`asura:chapters:${slug}:${order}`, 1000 * 60 * 5, async () => {
    const data = await fetchAsuraJson<{ data?: AsuraChapterRaw[]; chapters?: AsuraChapterRaw[] }>(
      `/series/${encodeURIComponent(slug)}/chapters`
    );
    const list = data.data ?? data.chapters ?? [];
    const chapters: ChapterSummary[] = list.map((ch) => {
      const chSlug = String(ch.slug ?? ch.id ?? '');
      const num = ch.number ?? ch.chapter_number;
      return {
        id: `asura-ch:${slug}:${chSlug}`,
        titleId: `asura:${slug}`,
        chapter: num != null ? String(num) : null,
        volume: null,
        title: ch.title || ch.name || null,
        language: 'en',
        pagesCount: ch.pages?.length ?? 1,
        publishedAt: ch.published_at || ch.created_at || new Date().toISOString(),
      };
    });
    return order === 'asc' ? [...chapters].reverse() : chapters;
  });
}

export async function getAsuraChapterPages(chapterId: string): Promise<ChapterPagesResponse> {
  const raw = chapterId.replace(/^asura-ch:/, '');
  const [slug, chSlug] = raw.split(':');
  const [detail, chapters, chapterData] = await Promise.all([
    getAsuraDetail(`asura:${slug}`).catch(() => null),
    getAsuraChapters(`asura:${slug}`, 'asc').catch(() => [] as ChapterSummary[]),
    fetchAsuraJson<{ data?: AsuraChapterRaw } & AsuraChapterRaw>(
      `/series/${encodeURIComponent(slug)}/chapters/${encodeURIComponent(chSlug)}`
    ),
  ]);

  const payload = (chapterData.data ?? chapterData) as {
    chapter?: AsuraChapterRaw;
  } & AsuraChapterRaw;
  const chRaw: AsuraChapterRaw = payload.chapter ?? payload;
  const pagesList = chRaw.pages ?? [];
  const pages: ChapterPage[] = pagesList
    .map((p, index) => {
      const url = typeof p === 'string' ? p : p.url || p.image || p.src || '';
      return url ? { index, url: buildProxyUrl(url) } : null;
    })
    .filter((p): p is ChapterPage => p !== null);

  const idx = chapters.findIndex((c) => c.id === chapterId);
  const currentChapter: ChapterSummary = chapters[idx] ?? {
    id: chapterId,
    titleId: `asura:${slug}`,
    chapter: chRaw.number != null ? String(chRaw.number) : null,
    volume: null,
    title: chRaw.title || chRaw.name || null,
    language: 'en',
    pagesCount: pages.length,
    publishedAt: chRaw.published_at || chRaw.created_at || new Date().toISOString(),
  };

  return {
    chapter: { ...currentChapter, pagesCount: pages.length },
    title: {
      id: `asura:${slug}`,
      title: detail?.title ?? slug,
      format: detail?.format ?? 'manhwa',
    },
    pages,
    prevChapterId: idx > 0 ? chapters[idx - 1].id : null,
    nextChapterId: idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1].id : null,
  };
}
