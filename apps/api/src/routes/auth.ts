import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context } from 'hono';
import type { UserProfile } from '@toontoday/shared';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { signSessionToken, verifySessionToken } from '../auth/token.js';

export const SESSION_COOKIE = 'toontoday_session';

interface DbUserRow {
  id: string;
  is_guest: number;
  google_id: string | null;
  email: string | null;
  name: string;
  avatar_url: string | null;
}

function rowToProfile(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    isGuest: row.is_guest === 1,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
  };
}

export function getSessionUser(c: Context): UserProfile | null {
  const cookieToken = getCookie(c, SESSION_COOKIE);
  const authHeader = c.req.header('Authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;

  const token = cookieToken || bearerToken;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, is_guest, google_id, email, name, avatar_url FROM users WHERE id = ?'
    )
    .get(payload.userId) as DbUserRow | undefined;

  return row ? rowToProfile(row) : null;
}

function setSessionCookie(c: Context, userId: string): void {
  const token = signSessionToken(userId);
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export const authRoutes = new Hono();

authRoutes.get('/me', (c) => {
  const user = getSessionUser(c);
  return c.json({
    user,
    googleConfigured: Boolean(config.googleClientId && config.googleClientSecret),
  });
});

authRoutes.post('/guest', (c) => {
  const existing = getSessionUser(c);
  if (existing) {
    return c.json({ user: existing });
  }

  const db = getDb();
  const id = `guest_${randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO users (id, is_guest, name, created_at) VALUES (?, 1, ?, ?)'
  ).run(id, 'Guest Reader', now);

  setSessionCookie(c, id);

  const user: UserProfile = {
    id,
    isGuest: true,
    email: null,
    name: 'Guest Reader',
    avatarUrl: null,
  };
  return c.json({ user }, 201);
});

authRoutes.post('/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/google', (c) => {
  if (!config.googleClientId || !config.googleClientSecret) {
    return c.redirect(`${config.frontendUrl}/?auth_error=google_not_configured`);
  }

  const state = randomUUID();
  setCookie(c, 'toontoday_oauth_state', state, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
    maxAge: 600,
  });

  const sp = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.googleRedirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${sp.toString()}`);
});

authRoutes.get('/google/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const expectedState = getCookie(c, 'toontoday_oauth_state');
  deleteCookie(c, 'toontoday_oauth_state', { path: '/' });

  const stateMatches =
    Boolean(state && expectedState) &&
    state!.length === expectedState!.length &&
    timingSafeEqual(Buffer.from(state!), Buffer.from(expectedState!));

  if (!code || !stateMatches) {
    return c.redirect(`${config.frontendUrl}/?auth_error=invalid_oauth_state`);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.googleClientId,
        client_secret: config.googleClientSecret,
        redirect_uri: config.googleRedirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return c.redirect(`${config.frontendUrl}/?auth_error=token_exchange_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return c.redirect(`${config.frontendUrl}/?auth_error=missing_access_token`);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      return c.redirect(`${config.frontendUrl}/?auth_error=userinfo_failed`);
    }

    const googleUser = (await profileRes.json()) as {
      id: string;
      email?: string;
      name?: string;
      picture?: string;
    };

    const db = getDb();
    const existingGoogle = db
      .prepare('SELECT id FROM users WHERE google_id = ?')
      .get(googleUser.id) as { id: string } | undefined;

    let userId: string;
    if (existingGoogle) {
      userId = existingGoogle.id;
      db.prepare(
        'UPDATE users SET email = ?, name = ?, avatar_url = ? WHERE id = ?'
      ).run(
        googleUser.email ?? null,
        googleUser.name ?? 'Reader',
        googleUser.picture ?? null,
        userId
      );
    } else {
      userId = `user_${randomUUID()}`;
      db.prepare(
        'INSERT INTO users (id, is_guest, google_id, email, name, avatar_url, created_at) VALUES (?, 0, ?, ?, ?, ?, ?)'
      ).run(
        userId,
        googleUser.id,
        googleUser.email ?? null,
        googleUser.name ?? 'Reader',
        googleUser.picture ?? null,
        new Date().toISOString()
      );
    }

    // Merge guest library/history if currently signed in as guest
    const currentGuest = getSessionUser(c);
    if (currentGuest?.isGuest && currentGuest.id !== userId) {
      db.prepare(
        `INSERT OR IGNORE INTO bookmarks (id, user_id, title_id, status, title, cover_url, format, updated_at)
         SELECT id, ?, title_id, status, title, cover_url, format, updated_at FROM bookmarks WHERE user_id = ?`
      ).run(userId, currentGuest.id);

      db.prepare(
        `INSERT OR IGNORE INTO reading_history (id, user_id, title_id, chapter_id, chapter_number, page_index, total_pages, title, cover_url, format, read_at)
         SELECT id, ?, title_id, chapter_id, chapter_number, page_index, total_pages, title, cover_url, format, read_at FROM reading_history WHERE user_id = ?`
      ).run(userId, currentGuest.id);
    }

    setSessionCookie(c, userId);
    return c.redirect(config.frontendUrl);
  } catch {
    return c.redirect(`${config.frontendUrl}/?auth_error=oauth_error`);
  }
});
