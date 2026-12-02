import { Hono } from 'hono';
import { config } from '../config.js';

const ALLOWED_HOST_SUFFIXES = [
  'uploads.mangadex.org',
  '.mangadex.network',
  's4.anilist.co',
  'cdn.myanimelist.net',
  'cdn.asurascans.com',
  'gg.asuracomic.net',
  'cdn.flamecomics.xyz',
];

function getRefererForHost(hostname: string): string {
  const lower = hostname.toLowerCase();
  if (lower.includes('asura')) return 'https://asuracomic.net/';
  if (lower.includes('flamecomics')) return 'https://flamecomics.xyz/';
  return 'https://mangadex.org/';
}

export function isAllowedImageHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith('.') ? lower.endsWith(suffix) : lower === suffix
  );
}

export function validateProxyTarget(rawUrl: string): URL | { error: string; status: 400 | 403 } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { error: 'Invalid URL', status: 400 };
  }

  if (parsed.protocol !== 'https:') {
    return { error: 'Only HTTPS image URLs are allowed', status: 400 };
  }

  if (parsed.username || parsed.password) {
    return { error: 'Credentials in URL are not allowed', status: 400 };
  }

  if (parsed.port && parsed.port !== '443') {
    return { error: 'Non-standard ports are not allowed', status: 403 };
  }

  if (!isAllowedImageHost(parsed.hostname)) {
    return { error: 'Host not allowlisted', status: 403 };
  }

  return parsed;
}

export const proxyRoutes = new Hono();

proxyRoutes.get('/image', async (c) => {
  const rawUrl = c.req.query('url');
  if (!rawUrl) {
    return c.json({ error: 'Missing url query parameter' }, 400);
  }

  const check = validateProxyTarget(rawUrl);
  if (!(check instanceof URL)) {
    return c.json({ error: check.error }, check.status);
  }

  try {
    let targetUrl = check;
    let upstream: Response | null = null;
    for (let hop = 0; hop < 3; hop += 1) {
      upstream = await fetch(targetUrl.toString(), {
        redirect: 'manual', // Validate every redirect hop against allowlist to prevent SSRF
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          Referer: getRefererForHost(targetUrl.hostname),
        },
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) break;
        const resolved = new URL(location, targetUrl).toString();
        const nextCheck = validateProxyTarget(resolved);
        if (!(nextCheck instanceof URL)) {
          // MangaDex blocks Cloudflare Worker IPs by redirecting to mangadex.org; let the client fetch directly
          if (check.hostname === 'uploads.mangadex.org' || check.hostname.endsWith('.mangadex.network')) {
            return c.redirect(check.toString(), 302);
          }
          return c.json({ error: `Redirect target not allowlisted: ${new URL(resolved).hostname}` }, 403);
        }
        targetUrl = nextCheck;
        continue;
      }
      break;
    }

    if (!upstream || !upstream.ok || !upstream.body) {
      if (check.hostname === 'uploads.mangadex.org' || check.hostname.endsWith('.mangadex.network')) {
        return c.redirect(check.toString(), 302);
      }
      return c.json({ error: `Upstream returned ${upstream?.status ?? 502}` }, 502);
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      if (check.hostname === 'uploads.mangadex.org' || check.hostname.endsWith('.mangadex.network')) {
        return c.redirect(check.toString(), 302);
      }
      return c.json({ error: 'Upstream response is not an image' }, 502);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return c.json({ error: 'Failed to fetch upstream image' }, 502);
  }
});
