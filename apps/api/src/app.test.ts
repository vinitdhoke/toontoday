import { describe, expect, it, beforeEach } from 'vitest';
import { createApp } from './app.js';
import { isAllowedImageHost, validateProxyTarget } from './routes/proxy.js';
import { isSuwayomiChapterId, isSuwayomiTitleId } from './providers/suwayomi.js';
import { signSessionToken, verifySessionToken } from './auth/token.js';
import { normalizeMangaDexSummary } from './providers/mangadex.js';
import { config } from './config.js';

describe('toontoday API', () => {
  beforeEach(() => {
    config.dbPath = ':memory:';
  });

  it('responds to /health', async () => {
    const app = createApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ status: 'ok', service: 'toontoday-api' });
  });

  it('signs and verifies session tokens', () => {
    const token = signSessionToken('user_123');
    const verified = verifySessionToken(token);
    expect(verified?.userId).toBe('user_123');
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it('enforces image proxy host allowlist', () => {
    expect(isAllowedImageHost('uploads.mangadex.org')).toBe(true);
    expect(isAllowedImageHost('cmdxd98sb0x3yprd.mangadex.network')).toBe(true);
    expect(isAllowedImageHost('s4.anilist.co')).toBe(true);
    expect(isAllowedImageHost('127.0.0.1')).toBe(false);
    expect(isAllowedImageHost('evil.example.com')).toBe(false);

    expect(validateProxyTarget('http://uploads.mangadex.org/a.jpg')).toEqual({
      error: 'Only HTTPS image URLs are allowed',
      status: 400,
    });
    expect(validateProxyTarget('https://user:pass@uploads.mangadex.org/a.jpg')).toEqual({
      error: 'Credentials in URL are not allowed',
      status: 400,
    });
    expect(validateProxyTarget('https://uploads.mangadex.org:8443/a.jpg')).toEqual({
      error: 'Non-standard ports are not allowed',
      status: 403,
    });
  });

  it('rejects invalid title IDs and unsafe cover URLs', async () => {
    const app = createApp();
    const badIdRes = await app.request('/api/v1/titles/..%2F..%2Fetc');
    expect(badIdRes.status).toBe(400);

    const guestRes = await app.request('/api/v1/auth/guest', { method: 'POST' });
    const sessionCookie = guestRes.headers.get('set-cookie')!.split(';')[0];

    const xssRes = await app.request('/api/v1/library', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        titleId: 'title-1',
        status: 'reading',
        title: 'Test',
        coverUrl: 'javascript:alert(1)',
        format: 'manhwa',
      }),
    });
    expect(xssRes.status).toBe(400);
  });

  it('validates Suwayomi IDs and rejects unconfigured Suwayomi image proxy', async () => {
    expect(isSuwayomiTitleId('suwayomi-42')).toBe(true);
    expect(isSuwayomiTitleId('suwayomi-abc')).toBe(false);
    expect(isSuwayomiChapterId('suwayomi-ch-42-10')).toBe(true);
    expect(isSuwayomiChapterId('suwayomi-ch-42')).toBe(false);

    const app = createApp();
    const res = await app.request('/api/v1/suwayomi/image?path=/api/v1/manga/1/thumbnail');
    expect(res.status).toBe(404);
  });

  it('normalizes MangaDex manga payload into TitleSummary', () => {
    const summary = normalizeMangaDexSummary({
      id: 'abc-123',
      attributes: {
        title: { en: 'Solo Leveling' },
        description: { en: 'Arise.' },
        originalLanguage: 'ko',
        status: 'completed',
        year: 2018,
        tags: [
          {
            id: 't1',
            attributes: { name: { en: 'Action' }, group: 'genre' },
          },
        ],
      },
      relationships: [
        {
          id: 'c1',
          type: 'cover_art',
          attributes: { fileName: 'cover.jpg' },
        },
        {
          id: 'a1',
          type: 'author',
          attributes: { name: 'Chugong' },
        },
      ],
    });

    expect(summary.id).toBe('abc-123');
    expect(summary.title).toBe('Solo Leveling');
    expect(summary.format).toBe('manhwa');
    expect(summary.status).toBe('completed');
    expect(summary.authors).toEqual(['Chugong']);
    expect(summary.genres).toEqual(['Action']);
    expect(summary.coverUrl).toContain('/api/v1/proxy/image?url=');
  });

  it('supports guest login and bookmark persistence', async () => {
    const app = createApp();
    const guestRes = await app.request('/api/v1/auth/guest', { method: 'POST' });
    expect(guestRes.status).toBe(201);
    const cookie = guestRes.headers.get('set-cookie');
    expect(cookie).toBeTruthy();

    const sessionCookie = cookie!.split(';')[0];

    const addRes = await app.request('/api/v1/library', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        titleId: 'title-1',
        status: 'reading',
        title: 'Omniscient Reader',
        coverUrl: 'https://example.com/cover.jpg',
        format: 'manhwa',
      }),
    });
    expect(addRes.status).toBe(200);

    const listRes = await app.request('/api/v1/library', {
      headers: { Cookie: sessionCookie },
    });
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: Array<{ titleId: string }> };
    expect(listJson.items.length).toBe(1);
    expect(listJson.items[0].titleId).toBe('title-1');
  });
});
