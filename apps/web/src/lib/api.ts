import type {
  BookmarkEntry,
  BookmarkStatus,
  ChapterPagesResponse,
  ChapterSummary,
  ContentFormat,
  DiscoverResponse,
  PublicationStatus,
  ReadingHistoryEntry,
  SearchResponse,
  TitleDetail,
  UserProfile,
} from '@toontoday/shared';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'https://toontoday-service.bintoonime.workers.dev/api/v1';

let inFlightRequests = 0;
const pendingListeners = new Set<(count: number) => void>();

function notifyPendingListeners() {
  for (const listener of pendingListeners) {
    listener(inFlightRequests);
  }
}

export function subscribePendingRequests(listener: (count: number) => void): () => void {
  pendingListeners.add(listener);
  listener(inFlightRequests);
  return () => {
    pendingListeners.delete(listener);
  };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  inFlightRequests += 1;
  notifyPendingListeners();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`API ${res.status}: ${text || res.statusText}`);
    }
    return (await res.json()) as T;
  } finally {
    inFlightRequests = Math.max(0, inFlightRequests - 1);
    notifyPendingListeners();
  }
}

export const api = {
  getDiscover: () => apiFetch<DiscoverResponse>('/discover'),

  search: (params: {
    q?: string;
    format?: ContentFormat;
    status?: PublicationStatus;
    genres?: string[];
    sort?: string;
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.format && params.format !== 'unknown') sp.set('format', params.format);
    if (params.status && params.status !== 'unknown') sp.set('status', params.status);
    if (params.genres?.length) sp.set('genres', params.genres.join(','));
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    return apiFetch<SearchResponse>(`/search?${sp.toString()}`);
  },

  getTitle: (id: string) => apiFetch<TitleDetail>(`/titles/${id}`),

  getChapters: (
    id: string,
    opts?: { language?: string; order?: 'asc' | 'desc'; page?: number; limit?: number }
  ) => {
    const sp = new URLSearchParams();
    if (opts?.language) sp.set('language', opts.language);
    if (opts?.order) sp.set('order', opts.order);
    if (opts?.page) sp.set('page', String(opts.page));
    if (opts?.limit) sp.set('limit', String(opts.limit));
    return apiFetch<{ chapters: ChapterSummary[]; total: number }>(
      `/titles/${id}/chapters?${sp.toString()}`
    );
  },

  getChapterPages: (chapterId: string) =>
    apiFetch<ChapterPagesResponse>(`/chapters/${chapterId}/pages`),

  getMe: () =>
    apiFetch<{ user: UserProfile | null; googleConfigured: boolean }>('/auth/me'),

  continueAsGuest: () =>
    apiFetch<{ user: UserProfile }>('/auth/guest', { method: 'POST' }),

  logout: () => apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  getLibrary: () => apiFetch<{ items: BookmarkEntry[] }>('/library'),

  saveBookmark: (payload: {
    titleId: string;
    status: BookmarkStatus;
    title: string;
    coverUrl: string;
    format: ContentFormat;
  }) =>
    apiFetch<{ ok: boolean }>('/library', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeBookmark: (titleId: string) =>
    apiFetch<{ ok: boolean }>(`/library/${titleId}`, { method: 'DELETE' }),

  getHistory: () => apiFetch<{ items: ReadingHistoryEntry[] }>('/history'),

  saveHistory: (payload: {
    titleId: string;
    chapterId: string;
    chapterNumber: string | null;
    pageIndex: number;
    totalPages: number;
    title: string;
    coverUrl: string;
    format: ContentFormat;
  }) =>
    apiFetch<{ ok: boolean }>('/history', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
