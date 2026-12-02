export type ContentFormat = 'manga' | 'manhwa' | 'manhua' | 'unknown';

export type PublicationStatus = 'ongoing' | 'completed' | 'hiatus' | 'cancelled' | 'unknown';

export type BookmarkStatus = 'reading' | 'plan_to_read' | 'completed' | 'dropped';

export type ReadingMode = 'vertical' | 'single' | 'double';

export type ReadingDirection = 'ltr' | 'rtl';

export interface TitleSummary {
  id: string; // MangaDex UUID (primary catalog ID)
  anilistId?: number;
  title: string;
  altTitles?: string[];
  description: string;
  coverUrl: string;
  bannerUrl?: string;
  format: ContentFormat;
  status: PublicationStatus;
  year?: number;
  genres: string[];
  authors: string[];
  score?: number; // 0-100 normalized score (from AniList or MangaDex)
  popularity?: number;
  latestChapter?: string;
  updatedAt?: string;
}

export interface TitleDetail extends TitleSummary {
  artists: string[];
  contentRating: string;
  originalLanguage: string;
  availableLanguages: string[];
  externalLinks?: {
    mangadex?: string;
    anilist?: string;
    mal?: string;
  };
}

export interface ChapterSummary {
  id: string;
  titleId: string;
  chapter: string | null;
  volume: string | null;
  title: string | null;
  language: string;
  pagesCount: number;
  publishedAt: string;
  scanlationGroup?: string;
  externalUrl?: string | null;
}

export interface ChapterPage {
  index: number;
  url: string; // Proxied URL through toontoday API
  fallbackUrl?: string;
}

export interface ChapterPagesResponse {
  chapter: ChapterSummary;
  title: {
    id: string;
    title: string;
    format: ContentFormat;
  };
  pages: ChapterPage[];
  prevChapterId: string | null;
  nextChapterId: string | null;
}

export interface DiscoverResponse {
  featured: TitleSummary[];
  trendingManhwa: TitleSummary[];
  popularManga: TitleSummary[];
  recentlyUpdated: TitleSummary[];
  suwayomiLibrary?: TitleSummary[];
}

export interface SearchResponse {
  items: TitleSummary[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface UserProfile {
  id: string;
  isGuest: boolean;
  email?: string | null;
  name: string;
  avatarUrl?: string | null;
}

export interface BookmarkEntry {
  id: string;
  titleId: string;
  status: BookmarkStatus;
  title: string;
  coverUrl: string;
  format: ContentFormat;
  updatedAt: string;
}

export interface ReadingHistoryEntry {
  id: string;
  titleId: string;
  chapterId: string;
  chapterNumber: string | null;
  pageIndex: number;
  totalPages: number;
  title: string;
  coverUrl: string;
  format: ContentFormat;
  readAt: string;
}
