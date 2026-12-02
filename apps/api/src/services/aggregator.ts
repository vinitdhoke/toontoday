import type {
  ChapterPagesResponse,
  ChapterSummary,
  ContentFormat,
  DiscoverResponse,
  PublicationStatus,
  SearchResponse,
  TitleDetail,
  TitleSummary,
} from '@toontoday/shared';
import { cached } from '../cache.js';
import { enrichFromAniList } from '../providers/anilist.js';
import {
  getMangaDexChapterPages,
  getMangaDexChapters,
  getMangaDexDetail,
  searchMangaDex,
} from '../providers/mangadex.js';

export async function getDiscover(): Promise<DiscoverResponse> {
  return cached('agg:discover', 1000 * 60 * 5, async () => {
    const [manhwaRes, mangaRes, recentRes] = await Promise.all([
      searchMangaDex({ format: 'manhwa', sort: 'followedCount', limit: 12 }),
      searchMangaDex({ format: 'manga', sort: 'followedCount', limit: 12 }),
      searchMangaDex({ sort: 'latestUploadedChapter', limit: 12 }),
    ]);

    const featuredCandidates: TitleSummary[] = [];
    for (let i = 0; i < 3; i++) {
      if (manhwaRes.items[i]) featuredCandidates.push(manhwaRes.items[i]);
      if (mangaRes.items[i]) featuredCandidates.push(mangaRes.items[i]);
    }

    const featured = await Promise.all(
      featuredCandidates.slice(0, 5).map(async (item) => {
        const al = await enrichFromAniList(item.title);
        return al
          ? {
              ...item,
              anilistId: al.anilistId,
              score: al.score ?? item.score,
              bannerUrl: al.bannerUrl ?? item.bannerUrl,
            }
          : item;
      })
    );

    return {
      featured,
      trendingManhwa: manhwaRes.items,
      popularManga: mangaRes.items,
      recentlyUpdated: recentRes.items,
    };
  });
}

export async function searchTitles(params: {
  q?: string;
  format?: ContentFormat;
  status?: PublicationStatus;
  genres?: string[];
  sort?: 'followedCount' | 'rating' | 'latestUploadedChapter' | 'relevance';
  page?: number;
  limit?: number;
}): Promise<SearchResponse> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(40, Math.max(1, params.limit ?? 20));
  const offset = (page - 1) * limit;

  const res = await searchMangaDex({
    q: params.q,
    format: params.format,
    status: params.status,
    genres: params.genres,
    sort: params.sort,
    limit,
    offset,
  });

  return {
    items: res.items,
    total: res.total,
    page,
    limit,
    hasMore: offset + res.items.length < res.total,
  };
}

export async function getTitleById(id: string): Promise<TitleDetail> {
  return cached(`agg:title:${id}`, 1000 * 60 * 15, async () => {
    const detail = await getMangaDexDetail(id);
    const al = await enrichFromAniList(detail.title);
    if (!al) return detail;

    return {
      ...detail,
      anilistId: al.anilistId,
      bannerUrl: al.bannerUrl ?? detail.bannerUrl,
      score: al.score ?? detail.score,
      externalLinks: {
        ...detail.externalLinks,
        anilist: al.siteUrl,
      },
    };
  });
}

export async function getTitleChapters(
  id: string,
  options: { language?: string; order?: 'asc' | 'desc'; page?: number; limit?: number } = {}
): Promise<{ chapters: ChapterSummary[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(500, Math.max(1, options.limit ?? 100));
  const offset = (page - 1) * limit;

  const res = await getMangaDexChapters(id, {
    language: options.language,
    order: options.order,
    limit,
    offset,
  });

  return {
    chapters: res.chapters,
    total: res.total,
    page,
    limit,
  };
}

export async function getChapterPages(
  chapterId: string
): Promise<ChapterPagesResponse> {
  const { chapter, titleId, pages } = await getMangaDexChapterPages(chapterId);

  const [titleDetail, chaptersRes] = await Promise.all([
    titleId ? getMangaDexDetail(titleId).catch(() => null) : Promise.resolve(null),
    titleId
      ? getMangaDexChapters(titleId, {
          language: chapter.language || 'en',
          order: 'asc',
          limit: 500,
        }).catch(() => ({ chapters: [] as ChapterSummary[], total: 0 }))
      : Promise.resolve({ chapters: [] as ChapterSummary[], total: 0 }),
  ]);

  const list = chaptersRes.chapters;
  const idx = list.findIndex((c) => c.id === chapterId);
  const prevChapterId = idx > 0 ? list[idx - 1].id : null;
  const nextChapterId = idx >= 0 && idx < list.length - 1 ? list[idx + 1].id : null;

  return {
    chapter,
    title: {
      id: titleId,
      title: titleDetail?.title ?? 'Untitled',
      format: titleDetail?.format ?? 'unknown',
    },
    pages,
    prevChapterId,
    nextChapterId,
  };
}
