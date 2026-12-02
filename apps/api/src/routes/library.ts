import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import type { BookmarkEntry, ReadingHistoryEntry } from '@toontoday/shared';
import { getDb } from '../db/index.js';
import { getSessionUser } from './auth.js';

const safeCoverUrlSchema = z
  .string()
  .max(2048)
  .refine(
    (val) => val === '' || val.startsWith('https://') || val.startsWith('http://localhost:'),
    'Cover URL must use HTTPS or localhost'
  );

const bookmarkSchema = z.object({
  titleId: z.string().regex(/^[a-zA-Z0-9-]{1,64}$/),
  status: z.enum(['reading', 'plan_to_read', 'completed', 'dropped']),
  title: z.string().min(1).max(300),
  coverUrl: safeCoverUrlSchema,
  format: z.enum(['manga', 'manhwa', 'manhua', 'unknown']),
});

const historySchema = z.object({
  titleId: z.string().regex(/^[a-zA-Z0-9-]{1,64}$/),
  chapterId: z.string().regex(/^[a-zA-Z0-9-]{1,64}$/),
  chapterNumber: z.string().max(32).nullable(),
  pageIndex: z.number().int().min(0).max(5000),
  totalPages: z.number().int().min(0).max(5000),
  title: z.string().min(1).max(300),
  coverUrl: safeCoverUrlSchema,
  format: z.enum(['manga', 'manhwa', 'manhua', 'unknown']),
});

export const libraryRoutes = new Hono();

libraryRoutes.get('/library', (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ items: [] });

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title_id, status, title, cover_url, format, updated_at
       FROM bookmarks WHERE user_id = ? ORDER BY updated_at DESC`
    )
    .all(user.id) as Array<{
    id: string;
    title_id: string;
    status: BookmarkEntry['status'];
    title: string;
    cover_url: string;
    format: BookmarkEntry['format'];
    updated_at: string;
  }>;

  const items: BookmarkEntry[] = rows.map((r) => ({
    id: r.id,
    titleId: r.title_id,
    status: r.status,
    title: r.title,
    coverUrl: r.cover_url,
    format: r.format,
    updatedAt: r.updated_at,
  }));

  return c.json({ items });
});

libraryRoutes.post('/library', async (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ error: 'Authentication required' }, 401);

  const body = await c.req.json().catch(() => null);
  const parsed = bookmarkSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid payload', details: parsed.error.flatten() }, 400);
  }

  const data = parsed.data;
  const now = new Date().toISOString();
  const id = randomUUID();
  const db = getDb();

  db.prepare(
    `INSERT INTO bookmarks (id, user_id, title_id, status, title, cover_url, format, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, title_id) DO UPDATE SET
       status = excluded.status,
       title = excluded.title,
       cover_url = excluded.cover_url,
       format = excluded.format,
       updated_at = excluded.updated_at`
  ).run(id, user.id, data.titleId, data.status, data.title, data.coverUrl, data.format, now);

  return c.json({ ok: true, updatedAt: now });
});

libraryRoutes.delete('/library/:titleId', (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ error: 'Authentication required' }, 401);

  const titleId = c.req.param('titleId');
  const db = getDb();
  db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND title_id = ?').run(
    user.id,
    titleId
  );

  return c.json({ ok: true });
});

libraryRoutes.get('/history', (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ items: [] });

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title_id, chapter_id, chapter_number, page_index, total_pages, title, cover_url, format, read_at
       FROM reading_history WHERE user_id = ? ORDER BY read_at DESC LIMIT 50`
    )
    .all(user.id) as Array<{
    id: string;
    title_id: string;
    chapter_id: string;
    chapter_number: string | null;
    page_index: number;
    total_pages: number;
    title: string;
    cover_url: string;
    format: ReadingHistoryEntry['format'];
    read_at: string;
  }>;

  const items: ReadingHistoryEntry[] = rows.map((r) => ({
    id: r.id,
    titleId: r.title_id,
    chapterId: r.chapter_id,
    chapterNumber: r.chapter_number,
    pageIndex: r.page_index,
    totalPages: r.total_pages,
    title: r.title,
    coverUrl: r.cover_url,
    format: r.format,
    readAt: r.read_at,
  }));

  return c.json({ items });
});

libraryRoutes.post('/history', async (c) => {
  const user = getSessionUser(c);
  if (!user) return c.json({ error: 'Authentication required' }, 401);

  const body = await c.req.json().catch(() => null);
  const parsed = historySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid payload', details: parsed.error.flatten() }, 400);
  }

  const data = parsed.data;
  const now = new Date().toISOString();
  const id = randomUUID();
  const db = getDb();

  db.prepare(
    `INSERT INTO reading_history (id, user_id, title_id, chapter_id, chapter_number, page_index, total_pages, title, cover_url, format, read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, title_id) DO UPDATE SET
       chapter_id = excluded.chapter_id,
       chapter_number = excluded.chapter_number,
       page_index = excluded.page_index,
       total_pages = excluded.total_pages,
       title = excluded.title,
       cover_url = excluded.cover_url,
       format = excluded.format,
       read_at = excluded.read_at`
  ).run(
    id,
    user.id,
    data.titleId,
    data.chapterId,
    data.chapterNumber,
    data.pageIndex,
    data.totalPages,
    data.title,
    data.coverUrl,
    data.format,
    now
  );

  return c.json({ ok: true, readAt: now });
});
