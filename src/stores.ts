import type { Store } from './store.js';

export { memoryStore, tokenStore, type Store, type TokenStore } from './store.js';

export interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function webStorageStore(storage: WebStorageLike = globalThis.localStorage, prefix = 'spotify:'): Store {
  return {
    get(key) {
      const raw = storage.getItem(prefix + key);
      if (raw === null) return null;
      const { v, e } = JSON.parse(raw) as { v: string; e?: number };
      if (e !== undefined && e <= Date.now()) { storage.removeItem(prefix + key); return null; }
      return v;
    },
    set: (key, v, ttlMs) => storage.setItem(prefix + key, JSON.stringify({ v, e: ttlMs === undefined ? undefined : Date.now() + ttlMs })),
    delete: (key) => storage.removeItem(prefix + key),
  };
}

interface RedisBase {
  get(key: string): Promise<string | null>;
  del(key: string): Promise<unknown>;
}

export interface RedisLike extends RedisBase {
  set(key: string, value: string, options?: { expiration: { type: 'PX'; value: number } }): Promise<unknown>;
}

export interface IoRedisLike extends RedisBase {
  set(key: string, value: string): Promise<unknown>;
  set(key: string, value: string, mode: 'PX', ms: number): Promise<unknown>;
}

export interface UpstashLike {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: string, options?: { px: number }): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

interface Prefix { prefix?: string }

const ttl = (ms: number) => Math.max(1, Math.ceil(ms));

export function redisStore(client: RedisLike, { prefix = '' }: Prefix = {}): Store {
  return {
    get: (key) => client.get(prefix + key),
    set: (key, value, ms) => client.set(prefix + key, value, ms === undefined ? undefined : { expiration: { type: 'PX', value: ttl(ms) } }),
    delete: (key) => client.del(prefix + key),
  };
}

export function ioredisStore(client: IoRedisLike, { prefix = '' }: Prefix = {}): Store {
  return {
    get: (key) => client.get(prefix + key),
    set: (key, value, ms) => (ms === undefined ? client.set(prefix + key, value) : client.set(prefix + key, value, 'PX', ttl(ms))),
    delete: (key) => client.del(prefix + key),
  };
}

export function upstashStore(client: UpstashLike, { prefix = '' }: Prefix = {}): Store {
  return {
    // Upstash deserializes stored JSON, so values are wrapped to come back as strings.
    async get(key) {
      const v = await client.get<{ v: string } | string>(prefix + key);
      return v == null ? null : (typeof v === 'string' ? JSON.parse(v) as { v: string } : v).v;
    },
    set: (key, v, ms) => client.set(prefix + key, JSON.stringify({ v }), ms === undefined ? undefined : { px: ttl(ms) }),
    delete: (key) => client.del(prefix + key),
  };
}

export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<unknown>;
  delete(key: string): Promise<unknown>;
}

export function kvStore(kv: KvLike, { prefix = '' }: Prefix = {}): Store {
  return {
    get: (key) => kv.get(prefix + key),
    // Cloudflare KV rejects TTLs under 60 seconds.
    set: (key, value, ttlMs) => kv.put(prefix + key, value, ttlMs === undefined ? undefined : { expirationTtl: Math.max(60, Math.ceil(ttlMs / 1000)) }),
    delete: (key) => kv.delete(prefix + key),
  };
}
