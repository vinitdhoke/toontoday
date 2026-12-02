import { Hono } from 'hono';
import { z } from 'zod';
import { config } from '../config.js';
import { isSuwayomiConfigured } from '../providers/suwayomi.js';
import {
  getChapterPages,
  getDiscover,
  getTitleById,
  getTitleChapters,
  searchTitles,
} from '../services/aggregator.js';

const safeIdSchema = z.string().regex(/^[a-zA-Z0-9:._-]{1,160}$/, 'Invalid ID format');

const searchQuerySchema = z.object({
  q: z.string().max(120).optional(),
  format: z.enum(['manga', 'manhwa', 'manhua', 'unknown']).optional(),
  status: z.enum(['ongoing', 'completed', 'hiatus', 'cancelled', 'unknown']).optional(),
  genres: z.string().max(200).optional(),
  sort: z
    .enum(['followedCount', 'rating', 'latestUploadedChapter', 'relevance'])
    .optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(40).default(20),
});

const chaptersQuerySchema = z.object({
  language: z.string().regex(/^(all|[a-z]{2}(-[a-z0-9]{2,4})?)$/i).default('en'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(1500).default(500),
});

export const catalogRoutes = new Hono();

catalogRoutes.get('/discover', async (c) => {
  const data = await getDiscover();
  return c.json(data);
});

catalogRoutes.get('/search', async (c) => {
  const parsed = searchQuerySchema.safeParse({
    q: c.req.query('q') || undefined,
    format: c.req.query('format') || undefined,
    status: c.req.query('status') || undefined,
    genres: c.req.query('genres') || undefined,
    sort: c.req.query('sort') || undefined,
    page: c.req.query('page') || 1,
    limit: c.req.query('limit') || 20,
  });

  if (!parsed.success) {
    return c.json({ error: 'Invalid search parameters' }, 400);
  }

  const { q, format, status, genres: genresParam, sort, page, limit } = parsed.data;
  const genres = genresParam ? genresParam.split(',').filter(Boolean).slice(0, 10) : undefined;

  const data = await searchTitles({ q, format, status, genres, sort, page, limit });
  return c.json(data);
});

catalogRoutes.get('/titles/:id', async (c) => {
  const idCheck = safeIdSchema.safeParse(c.req.param('id'));
  if (!idCheck.success) {
    return c.json({ error: 'Invalid title ID' }, 400);
  }
  const data = await getTitleById(idCheck.data);
  return c.json(data);
});

catalogRoutes.get('/titles/:id/chapters', async (c) => {
  const idCheck = safeIdSchema.safeParse(c.req.param('id'));
  if (!idCheck.success) {
    return c.json({ error: 'Invalid title ID' }, 400);
  }

  const parsed = chaptersQuerySchema.safeParse({
    language: c.req.query('language') || 'en',
    order: c.req.query('order') || 'desc',
    page: c.req.query('page') || 1,
    limit: c.req.query('limit') || 100,
  });

  if (!parsed.success) {
    return c.json({ error: 'Invalid chapter query parameters' }, 400);
  }

  const data = await getTitleChapters(idCheck.data, parsed.data);
  return c.json(data);
});

catalogRoutes.get('/chapters/:chapterId/pages', async (c) => {
  const idCheck = safeIdSchema.safeParse(c.req.param('chapterId'));
  if (!idCheck.success) {
    return c.json({ error: 'Invalid chapter ID' }, 400);
  }
  const data = await getChapterPages(idCheck.data);
  return c.json(data);
});

catalogRoutes.get('/suwayomi/image', async (c) => {
  if (!isSuwayomiConfigured()) {
    return c.json({ error: 'Suwayomi is not configured' }, 404);
  }
  const path = c.req.query('path') || '';
  if (!/^\/api\/v1\/manga\/\d+\/(thumbnail|chapter\/\d+\/page\/\d+)$/.test(path)) {
    return c.json({ error: 'Invalid Suwayomi image path' }, 400);
  }

  try {
    const upstream = await fetch(`${config.suwayomiUrl}${path}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!upstream.ok || !upstream.body) {
      return c.json({ error: `Suwayomi returned ${upstream.status}` }, 502);
    }
    const contentType = (upstream.headers.get('content-type') || 'image/jpeg').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return c.json({ error: 'Upstream response is not an image' }, 502);
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return c.json({ error: 'Failed to fetch Suwayomi image' }, 502);
  }
});
