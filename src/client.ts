import { TokenManager, type Token, type TokenManagerOptions, type TokenSource } from './auth.js';
import { invalid } from './errors.js';
import type { SpotifyApi } from './generated/api.js';
import { operations } from './generated/operations.js';
import { Executor, type Operation, type Tier } from './operations.js';
import type { TokenStore } from './store.js';
import { Transport, type CallOptions, type Method, type TransportOptions } from './transport.js';
import { encodeQuery, parseJson, type MaybePromise } from './util.js';

export type { CallOptions } from './transport.js';
export { PagedRequest } from './pagination.js';

export type DeepPartial<T> = T extends readonly (infer U)[] ? DeepPartial<U>[] : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

export interface SpotifyClientOptions extends TransportOptions {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  token?: Token;
  tokenStore?: TokenStore;
  onToken?: TokenManagerOptions['onToken'];
  refreshMarginMs?: number;
  requireUser?: boolean;
  tokenUrl?: string;
  /** A static access token, a function returning one, or a custom token source. */
  auth?: string | (() => MaybePromise<string>) | TokenSource;
  tier?: Tier;
  market?: string;
  autoBatch?: boolean;
}

export interface RequestOptions extends CallOptions {
  method?: Method;
  query?: Record<string, unknown>;
  body?: unknown;
}

function tokenSource(o: SpotifyClientOptions): TokenSource {
  const { auth } = o;
  if (typeof auth === 'string') return { getAccessToken: () => auth };
  if (typeof auth === 'function') return { getAccessToken: auth };
  if (auth) return auth;
  return new TokenManager({
    clientId: o.clientId, clientSecret: o.clientSecret, refreshToken: o.refreshToken, token: o.token, store: o.tokenStore,
    onToken: o.onToken, refreshMarginMs: o.refreshMarginMs, requireUser: o.requireUser, tokenUrl: o.tokenUrl,
    fetch: o.fetch, timeoutMs: o.timeoutMs,
  });
}

const executors = new WeakMap<object, Executor>();

function bind(op: Operation) {
  return function (this: object, ...args: unknown[]) {
    const executor = executors.get(this);
    if (!executor) throw invalid(`${op.name} must be called on its client. Wrap it in an arrow function instead of destructuring it.`);
    return executor.invoke(op, args, args[op.args.length] as Record<string, unknown> | undefined);
  };
}

const namespaces = new Map<string, object>();
const root: Record<string, unknown> = {};
for (const op of Object.values(operations)) {
  const [ns, fn] = op.name.split('.');
  if (!fn) { root[ns!] = bind(op); continue; }
  let proto = namespaces.get(ns!) as Record<string, unknown> | undefined;
  if (!proto) namespaces.set(ns!, (proto = {}));
  proto[fn] = bind(op);
}

export interface SpotifyClient extends SpotifyApi {}

export class SpotifyClient {
  readonly tier: Tier;
  private readonly tokens: TokenSource;
  private readonly executor: Executor;

  constructor(options: SpotifyClientOptions = {}) {
    this.tier = options.tier ?? 'personal';
    this.tokens = tokenSource(options);
    this.executor = new Executor(new Transport(this.tokens, options), this.tier, options.market, options.autoBatch ?? true);
    executors.set(this, this.executor);
  }

  async getAccessToken(): Promise<string> {
    return this.tokens.getAccessToken();
  }

  clearCache(): Promise<void> {
    return this.executor.transport.clearCache();
  }

  call<T = unknown>(operation: string, params: Record<string, unknown> = {}, options: CallOptions = {}): Promise<T> {
    const op = Object.hasOwn(operations, operation) ? operations[operation] : undefined;
    if (!op) return Promise.reject(invalid(`Unknown operation: ${operation}`));
    return this.executor.invoke(op, op.args.map((a) => params[a]), { ...params, ...options }) as Promise<T>;
  }

  async request<T = unknown>(path: string, { method = 'GET', query, body, ...call }: RequestOptions = {}): Promise<T> {
    const clean = `/${path.replace(/^\/+/, '')}`;
    const { transport } = this.executor;
    const url = new URL(transport.baseUrl + clean);
    if (!url.href.startsWith(`${transport.baseUrl}/`)) throw invalid(`Path escapes the API base URL: ${path}`);
    const qs = encodeQuery(query);
    const text = await transport.request({
      operation: 'request', method, path: clean.split('?')[0]!, call, scope: 'none', safe: method !== 'POST',
      url: url.href + (url.search ? qs.replace('?', '&') : qs),
      ...(body !== undefined && { body: JSON.stringify(body), contentType: 'application/json' }),
    });
    return parseJson(text) as T;
  }
}

for (const [name, fn] of Object.entries(root)) Object.defineProperty(SpotifyClient.prototype, name, { value: fn, configurable: true, writable: true });
for (const [ns, proto] of namespaces) {
  Object.defineProperty(SpotifyClient.prototype, ns, {
    configurable: true,
    get(this: SpotifyClient) {
      const api = Object.create(proto) as object;
      executors.set(api, executors.get(this)!);
      Object.defineProperty(this, ns, { value: api });
      return api;
    },
  });
}
