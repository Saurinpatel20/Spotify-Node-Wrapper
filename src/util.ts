import { invalid, SpotifyError } from './errors.js';

export type MaybePromise<T> = T | Promise<T>;
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export const defaultFetch: FetchLike = (url, init) => globalThis.fetch(url, init);

export function env(name: string): string | undefined {
  try {
    return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] || undefined;
  } catch {
    return undefined;
  }
}

export function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export const base64url = (bytes: Uint8Array) => base64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function fromBase64url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const randomString = (bytes = 32) => base64url(crypto.getRandomValues(new Uint8Array(bytes)));

export function parseJson(text: string): unknown {
  if (!text) return null;
  try { return JSON.parse(text); } catch { return text; }
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => { clearTimeout(timer); reject(signal!.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function abortable<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

export interface RawResponse { status: number; text: string; headers: Headers }

export async function send(fetch: FetchLike, url: string, init: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<RawResponse> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  let timedOut = false;
  const timer = timeoutMs > 0 && timeoutMs !== Infinity ? setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs) : undefined;
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const method = init.method ?? 'GET';
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = res.status === 204 ? '' : await res.text();
    return { status: res.status, text, headers: res.headers };
  } catch (cause) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new SpotifyError(`Spotify request timed out after ${timeoutMs}ms: ${method} ${new URL(url).pathname}`, { code: 'timeout', method, url, cause });
    throw new SpotifyError(`Network error on ${method} ${new URL(url).pathname}: ${(cause as Error)?.message ?? cause}`, { code: 'network_error', method, url, cause });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function retryAfterSeconds(headers: Headers): number | undefined {
  const v = headers.get('retry-after');
  if (!v) return undefined;
  const n = Number(v);
  if (Number.isFinite(n)) return Math.max(0, n);
  const at = Date.parse(v);
  return Number.isNaN(at) ? undefined : Math.max(0, (at - Date.now()) / 1000);
}

export function encodeQuery(query: Record<string, unknown> | undefined): string {
  if (!query) return '';
  let out = '';
  const keys = Object.keys(query);
  if (keys.length > 1) keys.sort();
  for (const k of keys) {
    const v = query[k];
    if (v === undefined || v === null) continue;
    const value = Array.isArray(v) ? v.map((x) => encodeURIComponent(x)).join(',') : encodeURIComponent(String(v));
    out += `${out ? '&' : '?'}${encodeURIComponent(k)}=${value}`;
  }
  return out;
}

export class Limiter {
  private active = 0;
  private waiting: (() => void)[] = [];
  constructor(private max: number) {
    if (!(max >= 1)) throw invalid('concurrency must be at least 1');
  }
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max) await new Promise<void>((r) => this.waiting.push(r));
    else this.active++;
    try { return await fn(); } finally {
      const next = this.waiting.shift();
      if (next) next(); else this.active--;
    }
  }
}
