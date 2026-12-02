import { cached } from '../cache.js';
import { config } from '../config.js';

const JIKAN_API = 'https://api.jikan.moe/v4';

export interface JikanEnrichment {
  malId: number;
  score?: number; // 0-100 normalized
  malUrl?: string;
  synopsis?: string;
}

export async function enrichFromJikan(
  title: string
): Promise<JikanEnrichment | null> {
  const clean = title.trim();
  if (!clean) return null;

  return cached(`jikan:enrich:${clean.toLowerCase()}`, 1000 * 60 * 60 * 6, async () => {
    try {
      const sp = new URLSearchParams({
        q: clean,
        limit: '1',
        sfw: 'true',
      });
      const res = await fetch(`${JIKAN_API}/manga?${sp.toString()}`, {
        signal: AbortSignal.timeout(8_000),
        headers: {
          Accept: 'application/json',
          'User-Agent': config.userAgent,
        },
      });

      if (!res.ok) return null;
      const json = (await res.json()) as {
        data?: Array<{
          mal_id: number;
          url?: string;
          score?: number | null;
          synopsis?: string | null;
        }>;
      };

      const item = json.data?.[0];
      if (!item) return null;

      return {
        malId: item.mal_id,
        score: item.score ? Math.round(item.score * 10) : undefined,
        malUrl: item.url,
        synopsis: item.synopsis ?? undefined,
      };
    } catch {
      return null;
    }
  });
}
