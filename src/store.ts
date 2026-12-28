import type { Token } from './auth.js';
import { invalid } from './errors.js';
import type { MaybePromise } from './util.js';

export interface Store {
  get(key: string): MaybePromise<string | null | undefined>;
  set(key: string, value: string, ttlMs?: number): MaybePromise<unknown>;
  delete(key: string): MaybePromise<unknown>;
}

export interface TokenStore {
  get(): MaybePromise<Token | null | undefined>;
  set(token: Token): MaybePromise<unknown>;
  delete(): MaybePromise<unknown>;
}

export function memoryStore({ maxEntries = 500 }: { maxEntries?: number } = {}): Store & { clear(): void } {
  if (!(maxEntries >= 1)) throw invalid('maxEntries must be at least 1');
  const map = new Map<string, { value: string; expires: number }>();
  return {
    get(key) {
      const hit = map.get(key);
      if (!hit) return undefined;
      map.delete(key);
      if (hit.expires <= Date.now()) return undefined;
      map.set(key, hit);
      return hit.value;
    },
    set(key, value, ttlMs) {
      map.delete(key);
      map.set(key, { value, expires: ttlMs === undefined ? Infinity : Date.now() + ttlMs });
      if (map.size > maxEntries) map.delete(map.keys().next().value!);
    },
    delete(key) { map.delete(key); },
    clear() { map.clear(); },
  };
}

export function tokenStore(store: Store, key = 'spotify:token'): TokenStore {
  return {
    async get() {
      const raw = await store.get(key);
      return raw ? JSON.parse(raw) as Token : null;
    },
    set: (token) => store.set(key, JSON.stringify(token)),
    delete: () => store.delete(key),
  };
}
