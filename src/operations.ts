import { apiError, invalid, SpotifyError } from './errors.js';
import { operations } from './generated/operations.js';
import { toId, toUri, type SpotifyType } from './ids.js';
import { PagedRequest, type AnyPage } from './pagination.js';
import type { CallOptions, CacheScope, Method, Transport } from './transport.js';
import { base64, encodeQuery, parseJson } from './util.js';

export type Tier = 'personal' | 'business';
type PerTier = [personal: number, business: number];

export interface Operation {
  name: string;
  method: Method;
  path: string;
  args: string[];
  query?: string[];
  body?: string[];
  raw?: string;
  fixed?: Record<string, string>;
  ref?: SpotifyType;
  uri?: SpotifyType | 'any';
  cache: CacheScope;
  chunk?: { param: string; size: PerTier };
  page?: { limit: PerTier; cursor?: boolean; maxOffset?: number; byType?: boolean };
  maxLimit?: PerTier;
  unwrap?: string;
  empty?: boolean;
  coalesce?: string;
  unsafe?: boolean;
  businessOnly?: boolean;
}

export interface JsonSchema {
  type?: string;
  description?: string;
  enum?: string[];
  items?: JsonSchema;
  minimum?: number;
  maximum?: number;
  anyOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface OperationInfo {
  name: string;
  summary: string;
  method: Method;
  path: string;
  write: boolean;
  user: boolean;
  scopes: string[][];
  businessOnly?: boolean;
  deprecated?: boolean;
  paged?: boolean;
  args: string[];
  input: JsonSchema & { type: 'object'; properties: Record<string, JsonSchema>; required: string[] };
}

type Params = Record<string, unknown>;
const noOptions: CallOptions = {};

interface Batch { ids: Map<string, { resolve: (v: unknown) => void; reject: (e: unknown) => void }[]> }

export class Executor {
  private readonly tierIndex: 0 | 1;
  private readonly batches = new Map<string, Batch>();

  constructor(readonly transport: Transport, private readonly tier: Tier, private readonly market: string | undefined, private readonly autoBatch: boolean) {
    if (tier !== 'personal' && tier !== 'business') throw invalid(`Unknown tier: ${tier}`);
    this.tierIndex = tier === 'business' ? 1 : 0;
  }

  invoke(op: Operation, args: unknown[], options: (Params & CallOptions) | undefined): unknown {
    const call: CallOptions = options ?? noOptions;
    const params: Params = { ...options, ...op.fixed };
    op.args.forEach((name, i) => { params[name] = args[i]; });

    if (op.page) {
      const { limit, cursor, maxOffset, byType } = op.page;
      const unwrap = byType ? `${params.type}s` : op.unwrap;
      return new PagedRequest<unknown, AnyPage<unknown>>({
        first: (override) => this.single(op, { ...params, ...override }, call, unwrap) as Promise<AnyPage<unknown>>,
        next: (url) => this.follow(op, url, call, unwrap),
        maxLimit: limit[this.tierIndex],
        limit: params.limit as number | undefined,
        offset: params.offset as number | undefined,
        parallel: !cursor,
        maxOffset,
        concurrency: this.transport.concurrency,
      });
    }
    return (async () => {
      for (const name of op.args) if (params[name] === undefined || params[name] === null) throw invalid(`${op.name}: missing ${name}`);
      if (op.chunk) return this.chunked(op, params, call);
      if (op.coalesce && this.autoBatch && call.signal === undefined && call.timeoutMs === undefined && call.cache === undefined) return this.coalesced(op, params);
      return this.single(op, params, call, op.unwrap);
    })();
  }

  private url(op: Operation, params: Params): string {
    let path = op.path;
    const open = path.indexOf('{');
    if (open >= 0) {
      const close = path.indexOf('}', open);
      const k = path.slice(open + 1, close);
      const v = params[k];
      if (typeof v !== 'string' || !v || v === '.' || v === '..') throw invalid(`${op.name}: invalid ${k}`);
      path = path.slice(0, open) + (op.ref && op.ref !== 'user' ? toId(v, op.ref) : encodeURIComponent(op.ref ? toId(v, op.ref) : v)) + path.slice(close + 1);
    }
    let query: Params | undefined;
    if (op.query) {
      query = {};
      for (const k of op.query) query[k] = params[k];
      if (this.market && query.market === undefined && op.query.includes('market')) query.market = this.market;
    }
    return this.transport.baseUrl + path + encodeQuery(query);
  }

  private uri(op: Operation, v: unknown) {
    return toUri(v as string, op.uri === 'any' ? undefined : op.uri);
  }

  private body(op: Operation, params: Params): { body?: string; contentType?: string } {
    if (op.raw) {
      const image = params.image as string | Uint8Array;
      const body = typeof image === 'string' ? image.replace(/^data:image\/jpeg;base64,/, '') : base64(image);
      if (body.length > 256 * 1024) throw invalid(`${op.name}: the encoded image exceeds Spotify's 256 KB limit`);
      return { body, contentType: op.raw };
    }
    if (!op.body) return {};
    const out: Params = {};
    for (const k of op.body) {
      const v = params[k];
      if (v === undefined) continue;
      if (k === 'uris') out.uris = (v as string[]).map((x) => this.uri(op, x));
      else if (k === 'items') out.items = (v as string[]).map((x) => ({ uri: this.uri(op, x) }));
      else if (k === 'context_uri') out.context_uri = toUri(v as string);
      else if (k === 'device_ids') out.device_ids = [v];
      else if (k === 'offset') out.offset = typeof v === 'number' ? { position: v } : (v as { uri?: string }).uri ? { uri: this.uri(op, (v as { uri: string }).uri) } : v;
      else out[k] = v;
    }
    if (op.name === 'player.play' && !Object.keys(out).length) return {};
    return { body: JSON.stringify(out), contentType: 'application/json' };
  }

  private async send(op: Operation, url: string, call: CallOptions | undefined, unwrap: string | undefined, payload: { body?: string; contentType?: string } = {}) {
    const text = await this.transport.request({
      operation: op.name, method: op.method, path: op.path, url, ...payload, scope: op.cache, call,
      safe: op.method !== 'POST' && !op.unsafe,
      hint: op.businessOnly && this.tier === 'personal' ? ` (${op.name} requires the Business tier)` : undefined,
    });
    if (op.empty) return undefined;
    let data = parseJson(text);
    if (typeof data === 'string') throw apiError(502, 'Spotify returned a response that is not JSON', op.method, url);
    // Spotify search pages can contain null entries.
    if (op.path === '/search' && data) {
      for (const page of Object.values(data as Record<string, { items?: unknown[] }>)) if (page?.items) page.items = page.items.filter((x) => x != null);
    }
    if (unwrap && data) data = (data as Params)[unwrap] ?? null;
    return data;
  }

  private async single(op: Operation, params: Params, call: CallOptions | undefined, unwrap: string | undefined) {
    if (op.uri && op.query?.includes('uri')) params = { ...params, uri: this.uri(op, params.uri) };
    return this.send(op, this.url(op, params), call, unwrap, this.body(op, params));
  }

  private follow(op: Operation, next: string, call: CallOptions, unwrap: string | undefined) {
    const url = new URL(next);
    const base = new URL(this.transport.baseUrl);
    const prefix = url.origin === 'https://api.spotify.com' ? '/v1' : url.origin === base.origin ? base.pathname.replace(/\/$/, '') : undefined;
    if (prefix === undefined || !url.pathname.startsWith(`${prefix}/`)) throw invalid(`Refusing to follow a pagination link to ${url.origin}`);
    return this.send(op, this.transport.baseUrl + url.pathname.slice(prefix.length) + url.search, call, unwrap) as Promise<AnyPage<unknown>>;
  }

  private async chunked(op: Operation, params: Params, call: CallOptions): Promise<unknown> {
    const { param, size } = op.chunk!;
    const input = params[param];
    if (!Array.isArray(input)) throw invalid(`${op.name}: ${param} must be an array`);
    const values = input.map((v: string) => (param === 'ids' ? toId(v, op.ref) : this.uri(op, v)));
    const n = size[this.tierIndex];
    const split = (list: string[]) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));

    if (op.method === 'GET') {
      const unique = [...new Set(values)];
      const results = (await Promise.all(split(unique).map((part) => this.single(op, { ...params, [param]: part }, call, op.unwrap)))).flat();
      if (unique.length === values.length) return results;
      const byValue = new Map(unique.map((v, i) => [v, results[i]]));
      return values.map((v) => byValue.get(v));
    }

    if (op.name === 'playlists.replaceItems') {
      const [head = [], ...tail] = split(values);
      const replaced = await this.single(op, { ...params, uris: head }, call, undefined);
      return tail.length ? this.chunked(operations['playlists.addItems']!, { ...params, uris: tail.flat() }, call) : replaced;
    }
    if (op.name === 'playlists.addItems' && !values.length) throw invalid(`${op.name}: provide at least one item`);
    let last: unknown;
    let offset = 0;
    for (const part of split(values)) {
      const p: Params = { ...params, [param]: part };
      if (typeof p.position === 'number') p.position += offset;
      if (offset && last) p.snapshot_id = p.snapshot_id === undefined ? undefined : (last as { snapshot_id: string }).snapshot_id;
      last = await this.single(op, p, call, op.unwrap);
      offset += part.length;
    }
    return last;
  }

  private coalesced(op: Operation, params: Params): Promise<unknown> {
    const id = toId(params.id as string, op.ref);
    const key = `${op.name}|${params.market ?? ''}`;
    let batch = this.batches.get(key);
    if (!batch) {
      const created: Batch = { ids: new Map() };
      this.batches.set(key, created);
      queueMicrotask(() => { this.batches.delete(key); void this.flush(op, params, created); });
      batch = created;
    }
    const ids = batch.ids;
    return new Promise((resolve, reject) => {
      const waiting = ids.get(id);
      if (waiting) waiting.push({ resolve, reject });
      else ids.set(id, [{ resolve, reject }]);
    });
  }

  private async flush(op: Operation, params: Params, { ids }: Batch) {
    const one = (id: string) => this.single(op, { ...params, id }, undefined, op.unwrap).then(
      (v) => ids.get(id)!.forEach((w, i) => w.resolve(i ? structuredClone(v) : v)),
      (e) => ids.get(id)!.forEach((w) => w.reject(e)),
    );
    const list = [...ids.keys()];
    if (list.length === 1) return one(list[0]!);
    const many = operations[op.coalesce!]!;
    const { id: _, ...rest } = params;
    try {
      const results = (await this.chunked(many, { ...rest, ids: list }, {})) as unknown[];
      list.forEach((id, i) => {
        const v = results[i];
        if (v == null) {
          const e = apiError(404, { error: { status: 404, message: 'Resource not found' } }, 'GET', this.url(op, { ...rest, id }));
          ids.get(id)!.forEach((w) => w.reject(e));
        } else ids.get(id)!.forEach((w, j) => w.resolve(j ? structuredClone(v) : v));
      });
    } catch (e) {
      // One malformed ID fails the whole batch, so retry individually to isolate it.
      if (e instanceof SpotifyError && e.code === 'bad_request') { await Promise.all(list.map(one)); return; }
      for (const ws of ids.values()) ws.forEach((w) => w.reject(e));
    }
  }
}
