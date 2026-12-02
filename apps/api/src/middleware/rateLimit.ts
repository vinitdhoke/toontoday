import type { MiddlewareHandler } from 'hono';

interface Bucket {
  count: number;
  resetAt: number;
}

export function rateLimit(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}): MiddlewareHandler {
  const buckets = new Map<string, Bucket>();

  return async (c, next) => {
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip') ||
      'local';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      // Prune stale entries occasionally
      if (buckets.size > 5000) {
        for (const [k, v] of buckets) {
          if (now > v.resetAt) buckets.delete(k);
        }
      }
    } else {
      existing.count += 1;
      if (existing.count > options.max) {
        c.header('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
        return c.json({ error: 'Too many requests, please try again later.' }, 429);
      }
    }

    await next();
  };
}
