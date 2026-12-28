import type { TokenSource } from './auth.js';
import { apiError, invalid, SpotifyError } from './errors.js';
import { memoryStore, type Store } from './store.js';
import { abortable, defaultFetch, Limiter, parseJson, randomString, retryAfterSeconds, send, sleep, type FetchLike, type RawResponse } from './util.js';

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
export type CacheScope = 'catalog' | 'user' | 'none';

export interface CallOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  /** `false` skips the cache, `'reload'` refetches and stores, a number sets the TTL in ms. */
  cache?: boolean | number | 'reload';
}

export interface CacheOptions {
  ttlMs?: number;
  maxEntries?: number;
  store?: Store;
  /** Required with an external `store`. Use a distinct value per user. */
  namespace?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

export interface RequestEvent {
  operation: string;
  method: Method;
  path: string;
  url: string;
  attempt: number;
}

export interface ResponseEvent extends RequestEvent {
  status: number | undefined;
  durationMs: number;
  error?: unknown;
}

export type Middleware = (request: RequestEvent, next: () => Promise<ResponseEvent>) => Promise<ResponseEvent>;

export interface TransportOptions {
  fetch?: FetchLike;
  baseUrl?: string;
  timeoutMs?: number;
  concurrency?: number;
  retry?: RetryOptions | false;
  cache?: boolean | CacheOptions;
  dedupe?: boolean;
  headers?: Record<string, string>;
  middleware?: readonly Middleware[];
}

export interface TransportRequest {
  operation: string;
  method: Method;
  path: string;
  url: string;
  body?: string;
  contentType?: string;
  scope: CacheScope;
  safe: boolean;
  hint?: string;
  call?: CallOptions;
}

interface Flight { promise: Promise<string>; controller: AbortController; waiters: number }

class ResponseCache {
  private readonly store: Store;
  private readonly shared: boolean;
  private readonly prefix: string;
  private generations: Record<string, string> = {};
  readonly ttlMs: number;

  constructor(o: CacheOptions) {
    this.ttlMs = o.ttlMs ?? 300000;
    this.shared = !!o.store;
    if (o.store && !o.namespace) throw invalid('cache.namespace is required with an external store so users never share cached data.');
    this.store = o.store ?? memoryStore({ maxEntries: o.maxEntries });
    this.prefix = `spotify:cache:${o.namespace ?? ''}:`;
  }

  // A failing cache backend must not fail the request.
  async key(scope: CacheScope, url: string): Promise<string | undefined> {
    try {
      const bucket = scope === 'catalog' ? 'catalog' : 'user';
      const gen = (this.shared ? await this.store.get(`${this.prefix}gen:${bucket}`) : this.generations[bucket]) ?? '0';
      return `${this.prefix}${bucket}:${gen}:${url}`;
    } catch { return undefined; }
  }

  async get(key: string): Promise<string | undefined> {
    try {
      const raw = await this.store.get(key);
      if (!raw) return undefined;
      const cut = raw.indexOf('|');
      return Number(raw.slice(0, cut)) > Date.now() ? raw.slice(cut + 1) : undefined;
    } catch { return undefined; }
  }

  async set(key: string, text: string, ttlMs: number) {
    try { await this.store.set(key, `${Date.now() + ttlMs}|${text}`, ttlMs); } catch {}
  }

  async invalidate(bucket: 'catalog' | 'user') {
    const gen = (this.generations[bucket] = randomString(8));
    if (this.shared) await this.store.set(`${this.prefix}gen:${bucket}`, gen);
  }
}

const remaining = (e: SpotifyError, until: number) =>
  new SpotifyError(e.message, { ...e, retryAfter: Math.ceil((until - Date.now()) / 1000) });

export class Transport {
  readonly baseUrl: string;
  readonly concurrency: number;
  private readonly fetch: FetchLike;
  private readonly limiter: Limiter;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly cache: ResponseCache | undefined;
  private readonly flights = new Map<string, Flight>();
  private readonly quota = new Map<string, { until: number; error: SpotifyError }>();
  private pausedUntil = 0;
  private pauseError: SpotifyError | undefined;

  constructor(private readonly tokens: TokenSource, private readonly options: TransportOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'https://api.spotify.com/v1').replace(/\/+$/, '');
    this.fetch = options.fetch ?? defaultFetch;
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.concurrency = options.concurrency ?? 6;
    this.limiter = new Limiter(this.concurrency);
    const retry = options.retry === false ? { maxRetries: 0 } : options.retry ?? {};
    this.maxRetries = retry.maxRetries ?? 3;
    this.baseDelayMs = retry.baseDelayMs ?? 400;
    this.maxDelayMs = retry.maxDelayMs ?? 30000;
    this.cache = options.cache ? new ResponseCache(options.cache === true ? {} : options.cache) : undefined;
  }

  async clearCache() {
    this.flights.clear();
    await Promise.all([this.cache?.invalidate('catalog'), this.cache?.invalidate('user')]);
  }

  async request(req: TransportRequest): Promise<string> {
    const signal = req.call?.signal;
    signal?.throwIfAborted();
    if (req.method !== 'GET') {
      try { return await this.execute(req, signal); } finally {
        this.flights.clear();
        // The write already happened, so a failing cache must not report it as failed.
        await this.cache?.invalidate('user').catch(() => {});
      }
    }

    const mode = req.call?.cache;
    let key: string | undefined;
    if (this.cache && mode !== false && (req.scope !== 'none' || mode !== undefined)) {
      key = await this.cache.key(req.scope, req.url);
      if (key && mode !== 'reload') {
        const hit = await this.cache.get(key);
        if (hit !== undefined) return hit;
      }
    }
    const load = async (s?: AbortSignal) => {
      const text = await this.execute(req, s);
      if (key) await this.cache!.set(key, text, typeof mode === 'number' ? mode : this.cache!.ttlMs);
      return text;
    };
    if (this.options.dedupe === false) return key ? load(signal) : this.execute(req, signal);
    return this.share(`${req.call?.timeoutMs ?? ''}|${req.url}`, key ? load : (s) => this.execute(req, s), signal);
  }

  private share(key: string, load: (s: AbortSignal) => Promise<string>, signal?: AbortSignal): Promise<string> {
    let flight = this.flights.get(key);
    if (!flight) {
      const controller = new AbortController();
      const created: Flight = { controller, waiters: 0, promise: load(controller.signal) };
      const done = () => { if (this.flights.get(key) === created) this.flights.delete(key); };
      created.promise.then(done, done);
      this.flights.set(key, created);
      flight = created;
    }
    const f = flight;
    f.waiters++;
    if (!signal) return f.promise;
    return abortable(f.promise, signal).catch((e) => {
      if (signal.aborted && --f.waiters === 0) {
        if (this.flights.get(key) === f) this.flights.delete(key);
        f.controller.abort();
      }
      throw e;
    });
  }

  private async observe(req: TransportRequest, attempt: number, run: () => Promise<RawResponse>): Promise<RawResponse> {
    const chain = this.options.middleware;
    if (!chain?.length) return run();
    const event: RequestEvent = { operation: req.operation, method: req.method, path: req.path, url: req.url, attempt };
    let outcome: { res: RawResponse } | { error: unknown } | undefined;
    const dispatch = async (i: number): Promise<ResponseEvent> => {
      const mw = chain[i];
      if (mw) return mw(event, () => dispatch(i + 1));
      const start = performance.now();
      try {
        const res = await run();
        outcome = { res };
        return { ...event, status: res.status, durationMs: performance.now() - start };
      } catch (error) {
        outcome = { error };
        return { ...event, status: undefined, durationMs: performance.now() - start, error };
      }
    };
    await dispatch(0);
    if (!outcome) throw invalid('Middleware must call next()');
    if ('error' in outcome) throw outcome.error;
    return outcome.res;
  }

  private async gate(req: TransportRequest, signal?: AbortSignal) {
    const blocked = this.quota.get(req.path);
    if (blocked) {
      if (blocked.until > Date.now()) throw remaining(blocked.error, blocked.until);
      this.quota.delete(req.path);
    }
    for (let wait = this.pausedUntil - Date.now(); wait > 0; wait = this.pausedUntil - Date.now()) {
      if (wait > this.maxDelayMs && this.pauseError) throw remaining(this.pauseError, this.pausedUntil);
      await sleep(wait, signal);
    }
  }

  private backoff(attempt: number) {
    return Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** attempt * (0.75 + Math.random() * 0.5));
  }

  private async execute(req: TransportRequest, signal?: AbortSignal): Promise<string> {
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      await this.gate(req, signal);
      let token = this.tokens.getAccessToken();
      if (typeof token !== 'string') token = await abortable(token, signal);
      const headers: Record<string, string> = { ...this.options.headers, authorization: `Bearer ${token}` };
      if (req.contentType) headers['content-type'] = req.contentType;
      let res: RawResponse;
      try {
        res = await this.limiter.run(async () => {
          await this.gate(req, signal);
          return this.observe(req, attempt, () => send(this.fetch, req.url, { method: req.method, headers, body: req.body }, req.call?.timeoutMs ?? this.timeoutMs, signal));
        });
      } catch (e) {
        const transient = e instanceof SpotifyError && (e.code === 'network_error' || e.code === 'timeout');
        if (!transient || !req.safe || attempt >= this.maxRetries) throw e;
        await sleep(this.backoff(attempt), signal);
        continue;
      }
      if (res.status >= 200 && res.status < 300) return res.text;

      if (res.status === 401 && !refreshed && (await this.tokens.invalidate?.(token))) {
        refreshed = true;
        attempt--;
        continue;
      }
      const retryAfter = retryAfterSeconds(res.headers);
      const error = apiError(res.status, parseJson(res.text), req.method, req.url, retryAfter, res.status === 403 ? req.hint : '');
      const delay = retryAfter !== undefined ? retryAfter * 1000 : this.backoff(attempt);

      if (error.code === 'quota_exceeded') {
        if (retryAfter) this.quota.set(req.path, { until: Date.now() + delay, error });
        throw error;
      }
      if (res.status === 429) {
        if (Date.now() + delay > this.pausedUntil) { this.pausedUntil = Date.now() + delay; this.pauseError = error; }
        if (attempt >= this.maxRetries || delay > this.maxDelayMs) throw error;
        continue;
      }
      if (req.safe && res.status >= 500 && res.status !== 501 && attempt < this.maxRetries && delay <= this.maxDelayMs) {
        await sleep(delay, signal);
        continue;
      }
      throw error;
    }
  }
}
