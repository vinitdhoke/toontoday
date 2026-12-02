import { Hono } from 'hono';
import { config } from '../config.js';

const ALLOWED_HOST_SUFFIXES = [
  'uploads.mangadex.org',
  '.mangadex.network',
  's4.anilist.co',
  'cdn.myanimelist.net',
];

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
    const upstream = await fetch(check.toString(), {
      redirect: 'error', // Prevent SSRF via open redirects on allowed hosts
      signal: AbortSignal.timeout(15_000),
      headers: {
        'User-Agent': config.userAgent,
        Referer: 'https://mangadex.org/',
      },
    });

    if (!upstream.ok || !upstream.body) {
      return c.json({ error: `Upstream returned ${upstream.status}` }, 502);
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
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
