import { cached } from '../cache.js';
import { config } from '../config.js';
import { buildProxyUrl } from './mangadex.js';

const ANILIST_API = 'https://graphql.anilist.co';

export interface AniListEnrichment {
  anilistId: number;
  score?: number;
  bannerUrl?: string;
  popularity?: number;
  siteUrl?: string;
}

const SEARCH_QUERY = `
query ($search: String) {
  Media(search: $search, type: MANGA, sort: POPULARITY_DESC) {
    id
    averageScore
    popularity
    bannerImage
    siteUrl
  }
}
`;

export async function enrichFromAniList(
  title: string
): Promise<AniListEnrichment | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;

  return cached(`al:enrich:${cleanTitle.toLowerCase()}`, 1000 * 60 * 60 * 6, async () => {
    try {
      const res = await fetch(ANILIST_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': config.userAgent,
        },
        body: JSON.stringify({
          query: SEARCH_QUERY,
          variables: { search: cleanTitle },
        }),
      });

      if (!res.ok) return null;
      const json = (await res.json()) as {
        data?: {
          Media?: {
            id: number;
            averageScore?: number | null;
            popularity?: number | null;
            bannerImage?: string | null;
            siteUrl?: string | null;
          } | null;
        };
      };

      const media = json.data?.Media;
      if (!media) return null;

      return {
        anilistId: media.id,
        score: media.averageScore ?? undefined,
        popularity: media.popularity ?? undefined,
        bannerUrl: media.bannerImage ? buildProxyUrl(media.bannerImage) : undefined,
        siteUrl: media.siteUrl ?? undefined,
      };
    } catch {
      return null;
    }
  });
}
