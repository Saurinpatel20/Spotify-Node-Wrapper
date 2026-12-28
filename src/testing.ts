import { SpotifyClient, type SpotifyClientOptions } from './client.js';
import { invalid } from './errors.js';
import type { SpotifyApi } from './generated/api.js';
import { catalog } from './generated/catalog.js';
import { fixtures, responses, type Models } from './generated/fixtures.js';
import { operations } from './generated/operations.js';
import type { Operation } from './operations.js';
import type { OperationName } from './query.js';
import { parseJson, type FetchLike } from './util.js';

type Fn<P extends string> = P extends `${infer N}.${infer M}`
  ? N extends keyof SpotifyApi ? (M extends keyof SpotifyApi[N] ? SpotifyApi[N][M] : never) : never
  : P extends keyof SpotifyApi ? SpotifyApi[P] : never;
type Result<P extends OperationName> = Fn<P> extends (...a: never[]) => infer R ? Awaited<R> : never;
type Loose<T> = T extends readonly (infer U)[] ? Loose<U>[] : T extends object ? { [K in keyof T]?: Loose<T[K]> } : T;

export interface RecordedRequest {
  operation: string;
  method: string;
  path: string;
  url: URL;
  id: string | undefined;
  query: Record<string, string>;
  body: unknown;
}

type Value<T> = Loose<T> | (T extends { items: (infer I)[]; next: unknown } ? Loose<I>[] : never);
export type MockHandler<T = unknown> = Value<T> | Response | ((request: RecordedRequest) => Value<T> | Response | Promise<Value<T> | Response>);

export interface MockOptions {
  handlers?: { [P in OperationName]?: MockHandler<Result<P>> };
  /** Serve generated sample data for unhandled operations. Default true. */
  fallback?: boolean;
  latencyMs?: number;
  client?: SpotifyClientOptions;
}

const BASE = 'https://api.spotify.com/v1';
type Obj = Record<string, any>;

const routes = Object.values(operations).map((op) => ({ op, re: new RegExp(`^${op.path.replace(/\{\w+\}/, '([^/]+)')}$`) }));

function expand(node: any, id = 'sample'): any {
  if (Array.isArray(node)) return node.map((n) => expand(n, id));
  if (!node || typeof node !== 'object') return node;
  if (node.$page) return page([expand(node.item, id)], node.$page === 'CursorPage', `${BASE}/`, {}, 50);
  if (node.$) return expand(fixtures[node.$], id);
  const out: Obj = {};
  for (const k in node) out[k] = expand(node[k], id);
  if (typeof out.type === 'string' && 'uri' in out) identify(out, id);
  return out;
}

function identify(o: Obj, id: string) {
  const seg = o.type === 'audiobook' ? 'show' : o.type;
  o.id = id;
  o.uri = `spotify:${seg}:${o.id}`;
  if ('href' in o) o.href = `${BASE}/${o.type}s/${o.id}`;
  if (o.external_urls) o.external_urls = { spotify: `https://open.spotify.com/${seg}/${o.id}` };
  return o;
}

function page(items: unknown[], cursor: boolean, href: string, query: Record<string, string>, fallbackLimit: number): Obj {
  const limit = Number(query.limit ?? fallbackLimit);
  const offset = Number(query.offset ?? query.after ?? 0) || 0;
  const link = (o: number) => {
    const u = new URL(href);
    u.search = new URLSearchParams({ ...query, limit: String(limit), [cursor ? 'after' : 'offset']: String(o) }).toString();
    return u.href;
  };
  const slice = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? link(offset + limit) : null;
  return cursor
    ? { href, limit, next, cursors: { after: next ? String(offset + limit) : null }, total: items.length, items: slice }
    : { href, limit, next, offset, previous: offset > 0 ? link(Math.max(0, offset - limit)) : null, total: items.length, items: slice };
}

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

function merge(base: any, over: any): any {
  if (over === undefined) return base;
  if (Array.isArray(over)) return Array.isArray(base) && base.length ? over.map((o, i) => merge(isObj(base[0]) && 'uri' in base[0] ? identify(structuredClone(base[0]), `sample${i}`) : base[0], o)) : over;
  if (!isObj(base) || !isObj(over)) return over;
  const out = { ...base };
  if (over.id && 'uri' in out && out.type) identify(out, over.id);
  for (const k in over) out[k] = merge(out[k], over[k]);
  return out;
}

export function mockError(status: number, message = 'Mock error', { reason, retryAfter }: { reason?: string; retryAfter?: number } = {}): Response {
  return Response.json({ error: { status, message, ...(reason && { reason }) } }, { status, headers: retryAfter === undefined ? {} : { 'retry-after': String(retryAfter) } });
}

export function fixture<K extends keyof Models>(model: K, overrides?: Loose<Models[K]>): Models[K] {
  if (!fixtures[model]) throw invalid(`No fixture for ${model}`);
  return merge(expand(fixtures[model]), overrides);
}

export type { Models };

export function createMockSpotify({ handlers = {}, fallback = true, latencyMs = 0, client: clientOptions = {} }: MockOptions = {}) {
  const table = new Map<string, MockHandler<any>>(Object.entries(handlers));
  const failures: { name?: string; response: Response }[] = [];
  const requests: RecordedRequest[] = [];
  const tier = clientOptions.tier === 'business' ? 1 : 0;

  function sample(op: Operation, req: RecordedRequest): any {
    const tpl = responses[`${op.method} ${op.path}`] as Obj | undefined;
    if (!tpl) return undefined;
    const limit = Math.min(20, op.page?.limit[tier] ?? 20);
    const href = req.url.origin + req.url.pathname;
    const build = (t: any) => (t?.$page ? page([expand(t.item)], t.$page === 'CursorPage', href, req.query, limit) : expand(t, req.id));
    if (op.path === '/search') {
      const out: Obj = {};
      for (const t of (req.query.type ?? '').split(',')) out[`${t}s`] = build(tpl[`${t}s`]);
      if (req.query.best_match === 'true') out.best_match = build(tpl.best_match);
      return out;
    }
    if (op.path === '/me/top/{type}') return build({ ...tpl, item: { $: req.id === 'tracks' ? 'Track' : 'Artist' } });
    if (req.query.ids) {
      const k = Object.keys(tpl)[0]!;
      return { [k]: req.query.ids.split(',').map((id) => expand(tpl[k][0], id)) };
    }
    if (op.path === '/me/library/contains') return (req.query.uris ?? '').split(',').map(() => false);
    if (tpl.$page || tpl.$ || Array.isArray(tpl)) return build(tpl);
    return Object.fromEntries(Object.entries(tpl).map(([k, v]) => [k, build(v)]));
  }

  function shape(op: Operation, req: RecordedRequest, value: any): any {
    const base = sample(op, req);
    const key = op.page?.byType ? `${req.query.type}s` : op.unwrap;
    const inner = key ? base[key] : base;
    let out: any;
    if (op.page && Array.isArray(value)) {
      out = page(merge(inner.items, value), !!op.page.cursor, req.url.origin + req.url.pathname, req.query, Math.min(20, op.page.limit[tier]));
    } else if (op.chunk && Array.isArray(value)) {
      const byId = new Map(value.filter((v) => v?.id).map((v) => [v.id, v]));
      out = inner.map((b: Obj, i: number) => merge(b, byId.size ? byId.get(b.id) : value[i]));
    } else out = merge(inner, value);
    return key ? { ...base, [key]: out } : out;
  }

  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input);
    if (latencyMs) await new Promise((r) => setTimeout(r, latencyMs));
    init.signal?.throwIfAborted();
    if (url.pathname.endsWith('/api/token')) {
      const grant = new URLSearchParams(String(init.body)).get('grant_type');
      return Response.json({ access_token: 'mock-token', token_type: 'Bearer', expires_in: 3600, ...(grant !== 'client_credentials' && { refresh_token: 'mock-refresh', scope: '' }) });
    }
    const method = init.method ?? 'GET';
    const path = url.pathname.replace(/^\/v1/, '');
    const query = Object.fromEntries(url.searchParams);
    const body = typeof init.body === 'string' ? parseJson(init.body) : undefined;
    const matches = routes.filter((r) => r.op.method === method && r.re.test(path));
    if (!matches.length) return mockError(404, `No mock route for ${method} ${path}`);
    const id = matches[0]!.re.exec(path)![1];
    const pick = matches.find(({ op }) => (op.fixed?.type ? op.fixed.type === id : op.name === 'playlists.reorderItems' ? isObj(body) && 'range_start' in body : table.has(op.name))) ?? matches[0]!;
    const { op } = pick;
    const req: RecordedRequest = { operation: op.name, method, path, url, id: id && decodeURIComponent(id), query, body };
    requests.push(req);

    const f = failures.findIndex((x) => !x.name || x.name === op.name);
    if (f >= 0) return failures.splice(f, 1)[0]!.response;
    if (op.businessOnly && tier === 0) return mockError(403, `${op.name} requires the Business tier`);
    const info = catalog.find((c) => c.name === op.name)!;
    for (const k of op.query ?? []) if (info.input.required.includes(k) && !query[k]) return mockError(400, `Missing parameter: ${k}`);
    const maxLimit = (op.page?.limit ?? op.maxLimit)?.[tier];
    if (maxLimit && Number(query.limit) > maxLimit) return mockError(400, 'Invalid limit');
    if (op.chunk) {
      const list = op.query?.includes(op.chunk.param) ? (query[op.chunk.param] ?? '').split(',') : (body as Obj)?.[op.chunk.param] ?? [];
      if (list.length > op.chunk.size[tier]) return mockError(400, `Too many ${op.chunk.param}`);
    }

    const handler = table.get(op.name);
    if (handler === undefined && !fallback) return mockError(404, `No mock handler for ${op.name}`);
    let value = typeof handler === 'function' ? await (handler as (r: RecordedRequest) => unknown)(req) : handler;
    if (value instanceof Response) return value.clone();
    if (op.empty) return new Response(null, { status: 204 });
    value = value === undefined ? sample(op, req) : shape(op, req, value);
    return value === null ? new Response(null, { status: 204 }) : Response.json(value);
  };

  const client = new SpotifyClient({ auth: 'mock-token', retry: { baseDelayMs: 1 }, autoBatch: false, ...clientOptions, fetch });
  return {
    client,
    fetch,
    requests,
    on<P extends OperationName>(name: P, handler: MockHandler<Result<P>>) { table.set(name, handler); return this; },
    failNext(status: number, options: { operation?: OperationName; times?: number; message?: string; reason?: string; retryAfter?: number } = {}) {
      for (let i = 0; i < (options.times ?? 1); i++) failures.push({ name: options.operation, response: mockError(status, options.message, options) });
      return this;
    },
    calls(name: OperationName) { return requests.filter((r) => r.operation === name); },
    reset() { requests.length = 0; failures.length = 0; },
  };
}

export type MockSpotify = ReturnType<typeof createMockSpotify>;
