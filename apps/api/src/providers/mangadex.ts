import type {
  ChapterPage,
  ChapterSummary,
  ContentFormat,
  PublicationStatus,
  TitleDetail,
  TitleSummary,
} from '@toontoday/shared';
import { config } from '../config.js';
import { cached } from '../cache.js';

const MANGADEX_API = 'https://api.mangadex.org';
const MANGADEX_UPLOADS = 'https://uploads.mangadex.org';

export function buildProxyUrl(rawUrl: string): string {
  return `${config.publicApiUrl}/api/v1/proxy/image?url=${encodeURIComponent(rawUrl)}`;
}

function pickLocalizedText(
  record: Record<string, string> | undefined,
  fallback = ''
): string {
  if (!record) return fallback;
  return (
    record.en ||
    record['ja-ro'] ||
    record['ko-ro'] ||
    record.ja ||
    record.ko ||
    Object.values(record)[0] ||
    fallback
  );
}

function mapFormat(originalLanguage?: string): ContentFormat {
  switch (originalLanguage) {
    case 'ko':
      return 'manhwa';
    case 'zh':
    case 'zh-hk':
      return 'manhua';
    case 'ja':
      return 'manga';
    default:
      return 'unknown';
  }
}

function mapStatus(status?: string): PublicationStatus {
  switch (status) {
    case 'ongoing':
    case 'completed':
    case 'hiatus':
    case 'cancelled':
      return status;
    default:
      return 'unknown';
  }
}

interface MangaDexRelationship {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
}

interface MangaDexManga {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles?: Array<Record<string, string>>;
    description?: Record<string, string>;
    originalLanguage?: string;
    status?: string;
    year?: number | null;
    contentRating?: string;
    lastChapter?: string | null;
    updatedAt?: string;
    availableTranslatedLanguages?: string[];
    tags?: Array<{
      id: string;
      attributes: {
        name: Record<string, string>;
        group?: string;
      };
    }>;
  };
  relationships?: MangaDexRelationship[];
}

interface MangaDexChapter {
  id: string;
  attributes: {
    volume: string | null;
    chapter: string | null;
    title: string | null;
    translatedLanguage: string;
    externalUrl: string | null;
    publishAt: string;
    pages: number;
  };
  relationships?: MangaDexRelationship[];
}

async function mdFetch<T>(path: string, params?: URLSearchParams): Promise<T> {
  const url = params ? `${MANGADEX_API}${path}?${params.toString()}` : `${MANGADEX_API}${path}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': config.userAgent,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`MangaDex API error ${res.status} on ${path}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export function normalizeMangaDexSummary(item: MangaDexManga): TitleSummary {
  const rels = item.relationships ?? [];
  const coverRel = rels.find((r) => r.type === 'cover_art');
  const coverFile = coverRel?.attributes?.fileName as string | undefined;
  const rawCoverUrl = coverFile
    ? `${MANGADEX_UPLOADS}/covers/${item.id}/${coverFile}.512.jpg`
    : '';

  const authors = rels
    .filter((r) => r.type === 'author')
    .map((r) => (r.attributes?.name as string) || '')
    .filter(Boolean);

  const genres = (item.attributes.tags ?? [])
    .filter((t) => t.attributes.group === 'genre' || t.attributes.group === 'theme')
    .map((t) => pickLocalizedText(t.attributes.name))
    .filter(Boolean);

  const altTitles = (item.attributes.altTitles ?? [])
    .map((alt) => Object.values(alt)[0])
    .filter(Boolean);

  return {
    id: item.id,
    title: pickLocalizedText(item.attributes.title, 'Untitled'),
    altTitles: altTitles.slice(0, 5),
    description: pickLocalizedText(item.attributes.description, 'No synopsis available.'),
    coverUrl: rawCoverUrl ? buildProxyUrl(rawCoverUrl) : '',
    format: mapFormat(item.attributes.originalLanguage),
    status: mapStatus(item.attributes.status),
    year: item.attributes.year ?? undefined,
    genres,
    authors: [...new Set(authors)],
    latestChapter: item.attributes.lastChapter ?? undefined,
    updatedAt: item.attributes.updatedAt,
  };
}

export function normalizeMangaDexDetail(item: MangaDexManga): TitleDetail {
  const summary = normalizeMangaDexSummary(item);
  const rels = item.relationships ?? [];
  const artists = rels
    .filter((r) => r.type === 'artist')
    .map((r) => (r.attributes?.name as string) || '')
    .filter(Boolean);

  return {
    ...summary,
    artists: [...new Set(artists)],
    contentRating: item.attributes.contentRating ?? 'safe',
    originalLanguage: item.attributes.originalLanguage ?? 'ja',
    availableLanguages: item.attributes.availableTranslatedLanguages ?? ['en'],
    externalLinks: {
      mangadex: `https://mangadex.org/title/${item.id}`,
    },
  };
}

export function normalizeMangaDexChapter(
  ch: MangaDexChapter,
  titleId: string
): ChapterSummary {
  const groupRel = (ch.relationships ?? []).find((r) => r.type === 'scanlation_group');
  const groupName = (groupRel?.attributes?.name as string) || undefined;

  return {
    id: ch.id,
    titleId,
    chapter: ch.attributes.chapter,
    volume: ch.attributes.volume,
    title: ch.attributes.title,
    language: ch.attributes.translatedLanguage,
    pagesCount: ch.attributes.pages,
    publishedAt: ch.attributes.publishAt,
    scanlationGroup: groupName,
    externalUrl: ch.attributes.externalUrl,
  };
}

export async function getTagMap(): Promise<Map<string, string>> {
  return cached('md:tags', 1000 * 60 * 60 * 6, async () => {
    const data = await mdFetch<{
      data: Array<{ id: string; attributes: { name: Record<string, string> } }>;
    }>('/manga/tag');
    const map = new Map<string, string>();
    for (const tag of data.data) {
      const name = pickLocalizedText(tag.attributes.name).toLowerCase();
      if (name) map.set(name, tag.id);
    }
    return map;
  });
}

export interface MangaDexSearchParams {
  q?: string;
  format?: ContentFormat;
  status?: PublicationStatus;
  genres?: string[];
  sort?: 'followedCount' | 'rating' | 'latestUploadedChapter' | 'relevance';
  limit?: number;
  offset?: number;
}

export async function searchMangaDex(
  params: MangaDexSearchParams
): Promise<{ items: TitleSummary[]; total: number }> {
  const sp = new URLSearchParams();
  const limit = Math.min(params.limit ?? 20, 40);
  const offset = params.offset ?? 0;

  sp.set('limit', String(limit));
  sp.set('offset', String(offset));
  sp.append('includes[]', 'cover_art');
  sp.append('includes[]', 'author');
  sp.append('contentRating[]', 'safe');
  sp.append('contentRating[]', 'suggestive');
  sp.append('hasAvailableChapters', 'true');
  sp.append('availableTranslatedLanguage[]', 'en');

  if (params.q && params.q.trim()) {
    sp.set('title', params.q.trim());
  }

  if (params.format === 'manhwa') {
    sp.append('originalLanguage[]', 'ko');
  } else if (params.format === 'manga') {
    sp.append('originalLanguage[]', 'ja');
  } else if (params.format === 'manhua') {
    sp.append('originalLanguage[]', 'zh');
    sp.append('originalLanguage[]', 'zh-hk');
  }

  if (params.status && params.status !== 'unknown') {
    sp.append('status[]', params.status);
  }

  if (params.genres && params.genres.length > 0) {
    const tagMap = await getTagMap();
    for (const g of params.genres) {
      const id = tagMap.get(g.toLowerCase().trim());
      if (id) sp.append('includedTags[]', id);
    }
  }

  const sortKey = params.sort ?? (params.q ? 'relevance' : 'followedCount');
  sp.set(`order[${sortKey}]`, 'desc');

  const cacheKey = `md:search:${sp.toString()}`;
  return cached(cacheKey, 1000 * 60 * 5, async () => {
    const res = await mdFetch<{
      data: MangaDexManga[];
      total: number;
    }>('/manga', sp);

    return {
      items: res.data.map(normalizeMangaDexSummary),
      total: res.total,
    };
  });
}

export async function getLatestHostedEnglishTitles(
  limit = 12
): Promise<TitleSummary[]> {
  return cached(`md:latest-en:${limit}`, 1000 * 60 * 5, async () => {
    const chParams = new URLSearchParams();
    chParams.append('translatedLanguage[]', 'en');
    chParams.set('includeEmptyPages', '0');
    chParams.set('includeExternalUrl', '0');
    chParams.set('includeFuturePublishAt', '0');
    chParams.append('contentRating[]', 'safe');
    chParams.append('contentRating[]', 'suggestive');
    chParams.set('order[readableAt]', 'desc');
    chParams.set('limit', '60');

    const chRes = await mdFetch<{ data: MangaDexChapter[] }>('/chapter', chParams);

    const latestByManga = new Map<string, string | null>();
    for (const ch of chRes.data) {
      const mangaRel = (ch.relationships ?? []).find((r) => r.type === 'manga');
      if (mangaRel?.id && !latestByManga.has(mangaRel.id)) {
        latestByManga.set(mangaRel.id, ch.attributes.chapter);
      }
      if (latestByManga.size >= limit) break;
    }

    const ids = [...latestByManga.keys()];
    if (ids.length === 0) return [];

    const mangaParams = new URLSearchParams();
    for (const id of ids) {
      mangaParams.append('ids[]', id);
    }
    mangaParams.set('limit', String(ids.length));
    mangaParams.append('includes[]', 'cover_art');
    mangaParams.append('includes[]', 'author');
    mangaParams.append('contentRating[]', 'safe');
    mangaParams.append('contentRating[]', 'suggestive');

    const mangaRes = await mdFetch<{ data: MangaDexManga[] }>('/manga', mangaParams);
    const byId = new Map<string, TitleSummary>();
    for (const m of mangaRes.data) {
      const summary = normalizeMangaDexSummary(m);
      const chNum = latestByManga.get(m.id);
      if (chNum && !summary.latestChapter) {
        summary.latestChapter = chNum;
      }
      byId.set(m.id, summary);
    }

    return ids.map((id) => byId.get(id)).filter((x): x is TitleSummary => Boolean(x));
  });
}

export async function getMangaDexDetail(id: string): Promise<TitleDetail> {
  return cached(`md:detail:${id}`, 1000 * 60 * 15, async () => {
    const sp = new URLSearchParams();
    sp.append('includes[]', 'cover_art');
    sp.append('includes[]', 'author');
    sp.append('includes[]', 'artist');

    const [mangaRes, statsRes] = await Promise.all([
      mdFetch<{ data: MangaDexManga }>(`/manga/${id}`, sp),
      mdFetch<{
        statistics: Record<
          string,
          { rating?: { bayesian?: number }; follows?: number }
        >;
      }>(`/statistics/manga/${id}`).catch(() => null),
    ]);

    const detail = normalizeMangaDexDetail(mangaRes.data);
    const stat = statsRes?.statistics?.[id];
    if (stat?.rating?.bayesian) {
      detail.score = Math.round(stat.rating.bayesian * 10);
    }
    if (stat?.follows) {
      detail.popularity = stat.follows;
    }
    return detail;
  });
}

export async function getMangaDexChapters(
  id: string,
  options: { language?: string; order?: 'asc' | 'desc'; limit?: number; offset?: number } = {}
): Promise<{ chapters: ChapterSummary[]; total: number }> {
  const lang = options.language ?? 'en';
  const order = options.order ?? 'desc';
  const requestedLimit = Math.min(options.limit ?? 500, 1500);
  const startOffset = options.offset ?? 0;

  const cacheKey = `md:chapters:v2:${id}:${lang}:${order}:${requestedLimit}:${startOffset}`;
  return cached(cacheKey, 1000 * 60 * 10, async () => {
    const allChapters: ChapterSummary[] = [];
    let total = 0;
    let offset = startOffset;

    while (allChapters.length < requestedLimit) {
      const batchLimit = Math.min(500, requestedLimit - allChapters.length);
      const sp = new URLSearchParams();
      if (lang !== 'all') {
        sp.append('translatedLanguage[]', lang);
      }
      sp.append('includes[]', 'scanlation_group');
      sp.set('order[volume]', order);
      sp.set('order[chapter]', order);
      sp.set('limit', String(batchLimit));
      sp.set('offset', String(offset));
      sp.append('contentRating[]', 'safe');
      sp.append('contentRating[]', 'suggestive');
      sp.append('contentRating[]', 'erotica');

      const res = await mdFetch<{ data: MangaDexChapter[]; total: number }>(
        `/manga/${id}/feed`,
        sp
      );

      total = res.total;
      const mapped = res.data
        .map((ch) => normalizeMangaDexChapter(ch, id))
        .filter((ch) => ch.pagesCount > 0 && !ch.externalUrl);

      allChapters.push(...mapped);
      offset += res.data.length;

      if (res.data.length < batchLimit || offset >= total) {
        break;
      }
    }

    return { chapters: allChapters, total };
  });
}

export async function getMangaDexChapterPages(chapterId: string): Promise<{
  chapter: ChapterSummary;
  titleId: string;
  pages: ChapterPage[];
}> {
  return cached(`md:pages:${chapterId}`, 1000 * 60 * 10, async () => {
    const sp = new URLSearchParams();
    sp.append('includes[]', 'scanlation_group');

    const [chRes, atHomeRes] = await Promise.all([
      mdFetch<{ data: MangaDexChapter }>(`/chapter/${chapterId}`, sp),
      mdFetch<{
        baseUrl: string;
        chapter: {
          hash: string;
          data: string[];
          dataSaver: string[];
        };
      }>(`/at-home/server/${chapterId}`),
    ]);

    const mangaRel = (chRes.data.relationships ?? []).find((r) => r.type === 'manga');
    const titleId = mangaRel?.id ?? '';
    const chapter = normalizeMangaDexChapter(chRes.data, titleId);

    const { baseUrl, chapter: atHomeChapter } = atHomeRes;
    const pages: ChapterPage[] = atHomeChapter.data.map((filename, index) => {
      const rawUrl = `${baseUrl}/data/${atHomeChapter.hash}/${filename}`;
      const saverUrl = `${baseUrl}/data-saver/${atHomeChapter.hash}/${
        atHomeChapter.dataSaver[index] ?? filename
      }`;
      return {
        index,
        url: buildProxyUrl(rawUrl),
        fallbackUrl: buildProxyUrl(saverUrl),
      };
    });

    return { chapter, titleId, pages };
  });
}
