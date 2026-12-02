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
import { enrichFromJikan } from '../providers/jikan.js';
import {
  getLatestHostedEnglishTitles,
  getMangaDexChapterPages,
  getMangaDexChapters,
  getMangaDexDetail,
  searchMangaDex,
} from '../providers/mangadex.js';
import {
  getSuwayomiChapterPages,
  getSuwayomiChapters,
  getSuwayomiLibrary,
  getSuwayomiTitleDetail,
  isSuwayomiChapterId,
  isSuwayomiConfigured,
  isSuwayomiTitleId,
} from '../providers/suwayomi.js';
import {
  getAsuraChapterPages,
  getAsuraChapters,
  getAsuraDetail,
  isAsuraChapterId,
  isAsuraTitleId,
  searchAsuraSeries,
} from '../providers/asurascans.js';
import {
  getFlameChapterPages,
  getFlameChapters,
  getFlameDetail,
  getFlameDiscover,
  isFlameChapterId,
  isFlameTitleId,
  searchFlameSeries,
} from '../providers/flamecomics.js';

function mergeUniqueTitles(...lists: TitleSummary[][]): TitleSummary[] {
  const seen = new Set<string>();
  const out: TitleSummary[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = item.title.trim().toLowerCase();
      if (!seen.has(item.id) && !seen.has(key)) {
        seen.add(item.id);
        seen.add(key);
        out.push(item);
      }
    }
  }
  return out;
}

export async function getDiscover(): Promise<DiscoverResponse> {
  return cached('agg:discover:v4', 1000 * 60 * 5, async () => {
    const [asuraRes, flameRes, manhwaRes, mangaRes, recentItems, suwayomiLibrary] =
      await Promise.all([
        searchAsuraSeries({ page: 1, limit: 12 }).catch(() => ({ items: [] as TitleSummary[], total: 0 })),
        getFlameDiscover().catch(() => ({ popular: [] as TitleSummary[], latest: [] as TitleSummary[] })),
        searchMangaDex({ format: 'manhwa', sort: 'followedCount', limit: 12 }).catch(() => ({ items: [] as TitleSummary[], total: 0 })),
        searchMangaDex({ format: 'manga', sort: 'followedCount', limit: 12 }).catch(() => ({ items: [] as TitleSummary[], total: 0 })),
        getLatestHostedEnglishTitles(12).catch(() => [] as TitleSummary[]),
        isSuwayomiConfigured() ? getSuwayomiLibrary().catch(() => [] as TitleSummary[]) : Promise.resolve([] as TitleSummary[]),
      ]);

    const featuredCandidates = mergeUniqueTitles(
      flameRes.popular.slice(0, 3),
      asuraRes.items.slice(0, 3),
      manhwaRes.items.slice(0, 2)
    );

    const featured = await Promise.all(
      featuredCandidates.slice(0, 5).map(async (item) => {
        const al = await enrichFromAniList(item.title).catch(() => null);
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
      trendingManhwa: mergeUniqueTitles(flameRes.popular, asuraRes.items, manhwaRes.items).slice(0, 18),
      popularManga: mangaRes.items,
      recentlyUpdated: mergeUniqueTitles(asuraRes.items, flameRes.latest, recentItems).slice(0, 18),
      ...(suwayomiLibrary.length > 0 ? { suwayomiLibrary } : {}),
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

  const [asuraRes, flameItems, mdRes] = await Promise.all([
    page === 1 && (!params.format || params.format === 'manhwa' || params.format === 'unknown')
      ? searchAsuraSeries({ q: params.q, page: 1, limit: 10 }).catch(() => ({ items: [] as TitleSummary[], total: 0 }))
      : Promise.resolve({ items: [] as TitleSummary[], total: 0 }),
    page === 1 && (!params.format || params.format === 'manhwa' || params.format === 'unknown')
      ? searchFlameSeries(params.q).catch(() => [] as TitleSummary[])
      : Promise.resolve([] as TitleSummary[]),
    searchMangaDex({
      q: params.q,
      format: params.format,
      status: params.status,
      genres: params.genres,
      sort: params.sort,
      limit,
      offset,
    }).catch(() => ({ items: [] as TitleSummary[], total: 0 })),
  ]);

  const merged = mergeUniqueTitles(asuraRes.items, flameItems.slice(0, 8), mdRes.items).slice(0, limit);
  const total = Math.max(mdRes.total, merged.length);

  return {
    items: merged,
    total,
    page,
    limit,
    hasMore: offset + mdRes.items.length < mdRes.total,
  };
}

export async function getTitleById(id: string): Promise<TitleDetail> {
  if (isSuwayomiTitleId(id)) {
    return getSuwayomiTitleDetail(id);
  }
  if (isAsuraTitleId(id)) {
    return getAsuraDetail(id);
  }
  if (isFlameTitleId(id)) {
    return getFlameDetail(id);
  }

  return cached(`agg:title:v2:${id}`, 1000 * 60 * 15, async () => {
    const detail = await getMangaDexDetail(id);
    const [al, jikan] = await Promise.all([
      enrichFromAniList(detail.title),
      enrichFromJikan(detail.title),
    ]);

    return {
      ...detail,
      anilistId: al?.anilistId,
      bannerUrl: al?.bannerUrl ?? detail.bannerUrl,
      score: al?.score ?? jikan?.score ?? detail.score,
      description:
        detail.description === 'No synopsis available.' && jikan?.synopsis
          ? jikan.synopsis
          : detail.description,
      externalLinks: {
        ...detail.externalLinks,
        anilist: al?.siteUrl,
        mal: jikan?.malUrl,
      },
    };
  });
}

export async function getTitleChapters(
  id: string,
  options: { language?: string; order?: 'asc' | 'desc'; page?: number; limit?: number } = {}
): Promise<{ chapters: ChapterSummary[]; total: number; page: number; limit: number }> {
  if (isSuwayomiTitleId(id)) {
    const chapters = await getSuwayomiChapters(id, options.order ?? 'desc');
    return {
      chapters,
      total: chapters.length,
      page: 1,
      limit: chapters.length || 100,
    };
  }
  if (isAsuraTitleId(id)) {
    const chapters = await getAsuraChapters(id, options.order ?? 'desc');
    return {
      chapters,
      total: chapters.length,
      page: 1,
      limit: chapters.length || 100,
    };
  }
  if (isFlameTitleId(id)) {
    const chapters = await getFlameChapters(id, options.order ?? 'desc');
    return {
      chapters,
      total: chapters.length,
      page: 1,
      limit: chapters.length || 100,
    };
  }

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
  if (isSuwayomiChapterId(chapterId)) {
    return getSuwayomiChapterPages(chapterId);
  }
  if (isAsuraChapterId(chapterId)) {
    return getAsuraChapterPages(chapterId);
  }
  if (isFlameChapterId(chapterId)) {
    return getFlameChapterPages(chapterId);
  }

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

  const list = chaptersRes.chapters.filter((c) => c.pagesCount > 0 && !c.externalUrl);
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
