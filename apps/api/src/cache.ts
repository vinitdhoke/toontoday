import { LRUCache } from 'lru-cache';

const store = new LRUCache<string, { value: unknown }>({
  max: 1000,
  ttl: 1000 * 60 * 5, // 5 minutes default
});

export async function cached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const hit = store.get(key);
  if (hit !== undefined) {
    return hit.value as T;
  }
  const value = await fetcher();
  store.set(key, { value }, { ttl: ttlMs });
  return value;
}

export function clearCache(): void {
  store.clear();
}
