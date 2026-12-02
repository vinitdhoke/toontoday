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

const FLAME_BASE = 'https://flamecomics.xyz';
const FLAME_CDN = 'https://cdn.flamecomics.xyz';

export function isFlameTitleId(id: string): boolean {
  return id.startsWith('flame:');
}

export function isFlameChapterId(id: string): boolean {
  return id.startsWith('flame-ch:');
}

function mapFlameStatus(status?: string): PublicationStatus {
  const s = (status || '').toLowerCase();
  if (s.includes('ongoing')) return 'ongoing';
  if (s.includes('complete')) return 'completed';
  if (s.includes('hiatus')) return 'hiatus';
  if (s.includes('drop') || s.includes('cancel')) return 'cancelled';
  return 'unknown';
}

function mapFlameFormat(type?: string): ContentFormat {
  const t = (type || '').toLowerCase();
  if (t.includes('manga')) return 'manga';
  if (t.includes('manhua')) return 'manhua';
  return 'manhwa';
}

interface FlameSeriesRaw {
  series_id?: number | string;
  id?: number | string;
  title?: string;
  description?: string;
  cover?: string;
  status?: string;
  type?: string;
  author?: string;
  artist?: string;
  categories?: string[];
  genres?: string[];
  last_edit?: string;
}

interface FlameChapterRaw {
  chapter_id?: number | string;
  token?: string;
  chapter?: number | string;
  title?: string;
  release_date?: string;
  images?: Record<string, { name?: string } | string>;
}

function buildFlameCover(seriesId: string, cover?: string): string {
  if (!cover) return '';
  if (cover.startsWith('http')) return buildProxyUrl(cover);
  return buildProxyUrl(`${FLAME_CDN}/uploads/images/series/${seriesId}/${cover}`);
}

function normalizeFlameSummary(raw: FlameSeriesRaw): TitleSummary {
  const seriesId = String(raw.series_id ?? raw.id ?? '');
  return {
    id: `flame:${seriesId}`,
    title: raw.title || 'Untitled',
    description: raw.description?.trim() || 'No synopsis available.',
    coverUrl: buildFlameCover(seriesId, raw.cover),
    format: mapFlameFormat(raw.type),
    status: mapFlameStatus(raw.status),
    genres: raw.categories ?? raw.genres ?? [],
    authors: raw.author ? [raw.author] : [],
    updatedAt: raw.last_edit,
  };
}

async function fetchFlameNextData<T>(path: string): Promise<T> {
  const res = await fetch(`${FLAME_BASE}${path}`, {
    signal: AbortSignal.timeout(10_000),
    headers: {
      'User-Agent': config.userAgent,
      Accept: 'text/html,application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`FlameComics error: ${res.status}`);
  }
  const html = await res.text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error('FlameComics __NEXT_DATA__ not found');
  }
  const parsed = JSON.parse(match[1]) as { props?: { pageProps?: T } };
  return (parsed.props?.pageProps ?? {}) as T;
}

export async function getFlameDiscover(): Promise<{
  popular: TitleSummary[];
  latest: TitleSummary[];
}> {
  return cached('flame:discover', 1000 * 60 * 5, async () => {
    const props = await fetchFlameNextData<{
      popularEntries?: FlameSeriesRaw[];
      latestEntries?: Array<{ series?: FlameSeriesRaw } & FlameSeriesRaw>;
    }>('/');
    const popular = (props.popularEntries ?? []).map(normalizeFlameSummary);
    const latest = (props.latestEntries ?? []).map((entry) =>
      normalizeFlameSummary(entry.series ?? entry)
    );
    return { popular, latest };
  });
}

export async function searchFlameSeries(q?: string): Promise<TitleSummary[]> {
  const { popular, latest } = await getFlameDiscover();
  const combined = [...popular, ...latest];
  const seen = new Set<string>();
  const unique = combined.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  if (!q) return unique;
  const lower = q.toLowerCase();
  return unique.filter((item) => item.title.toLowerCase().includes(lower));
}

export async function getFlameDetail(id: string): Promise<TitleDetail> {
  const seriesId = id.replace(/^flame:/, '');
  return cached(`flame:detail:${seriesId}`, 1000 * 60 * 15, async () => {
    const props = await fetchFlameNextData<{ series?: FlameSeriesRaw }>(
      `/series/${encodeURIComponent(seriesId)}`
    );
    const raw = props.series ?? { series_id: seriesId };
    const summary = normalizeFlameSummary(raw);
    return {
      ...summary,
      artists: raw.artist ? [raw.artist] : [],
      contentRating: 'safe',
      originalLanguage: 'ko',
      availableLanguages: ['en'],
    };
  });
}

export async function getFlameChapters(
  id: string,
  order: 'asc' | 'desc' = 'desc'
): Promise<ChapterSummary[]> {
  const seriesId = id.replace(/^flame:/, '');
  return cached(`flame:chapters:${seriesId}:${order}`, 1000 * 60 * 5, async () => {
    const props = await fetchFlameNextData<{ chapters?: FlameChapterRaw[] }>(
      `/series/${encodeURIComponent(seriesId)}`
    );
    const list = props.chapters ?? [];
    const chapters: ChapterSummary[] = list.map((ch) => {
      const token = String(ch.token ?? ch.chapter_id ?? '');
      const count = ch.images ? Object.keys(ch.images).length : 1;
      return {
        id: `flame-ch:${seriesId}:${token}`,
        titleId: `flame:${seriesId}`,
        chapter: ch.chapter != null ? String(ch.chapter) : null,
        volume: null,
        title: ch.title || null,
        language: 'en',
        pagesCount: count,
        publishedAt: ch.release_date || new Date().toISOString(),
      };
    });
    return order === 'asc' ? [...chapters].reverse() : chapters;
  });
}

export async function getFlameChapterPages(chapterId: string): Promise<ChapterPagesResponse> {
  const raw = chapterId.replace(/^flame-ch:/, '');
  const [seriesId, token] = raw.split(':');
  const [detail, chapters, props] = await Promise.all([
    getFlameDetail(`flame:${seriesId}`).catch(() => null),
    getFlameChapters(`flame:${seriesId}`, 'asc').catch(() => [] as ChapterSummary[]),
    fetchFlameNextData<{ chapter?: FlameChapterRaw }>(
      `/series/${encodeURIComponent(seriesId)}/${encodeURIComponent(token)}`
    ),
  ]);

  const chRaw = props.chapter ?? {};
  const imageEntries = Object.values(chRaw.images ?? {});
  const pages: ChapterPage[] = imageEntries
    .map((entry, index) => {
      const name = typeof entry === 'string' ? entry : entry.name || '';
      if (!name) return null;
      const url = name.startsWith('http')
        ? name
        : `${FLAME_CDN}/uploads/images/series/${seriesId}/${token}/${name}`;
      return { index, url: buildProxyUrl(url) };
    })
    .filter((p): p is ChapterPage => p !== null);

  const idx = chapters.findIndex((c) => c.id === chapterId);
  const currentChapter: ChapterSummary = chapters[idx] ?? {
    id: chapterId,
    titleId: `flame:${seriesId}`,
    chapter: chRaw.chapter != null ? String(chRaw.chapter) : null,
    volume: null,
    title: chRaw.title || null,
    language: 'en',
    pagesCount: pages.length,
    publishedAt: chRaw.release_date || new Date().toISOString(),
  };

  return {
    chapter: { ...currentChapter, pagesCount: pages.length },
    title: {
      id: `flame:${seriesId}`,
      title: detail?.title ?? seriesId,
      format: detail?.format ?? 'manhwa',
    },
    pages,
    prevChapterId: idx > 0 ? chapters[idx - 1].id : null,
    nextChapterId: idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1].id : null,
  };
}
