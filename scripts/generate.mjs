import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';
import { operations } from './operations.mjs';

const load = (tier) => parse(readFileSync(`spec/${tier}.yaml`, 'utf8'));
const P = load('personal');
const B = load('business');
const deref = (d, x) => (x?.$ref ? deref(d, x.$ref.slice(2).split('/').reduce((a, k) => a[k], d)) : x);
const refName = (x) => x?.$ref?.split('/').pop() ?? (x?.allOf?.length === 1 ? refName(x.allOf[0]) : undefined);
const camel = (s) => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());
const pascal = (s) => s.split(/[._]/).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const lit = (v) => (typeof v === 'string' ? `'${v}'` : String(v));
const union = (parts) => [...new Set(parts)].join(' | ');
const arr = (t) => (/[|&]/.test(t) ? `(${t})[]` : `${t}[]`);

const clean = (s = '') => s
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/\[([^\]]+)\]\((\/[^)]+)\)/g, '[$1](https://developer.spotify.com$2)')
  .replace(/\\([.*_])/g, '$1')
  .replace(/\s+/g, ' ')
  .replace(/^\*\*Deprecated:?\*\*:?\s*/i, '')
  .trim();
const firstSentence = (s) => {
  const t = clean(s);
  const m = t.match(/^(.{10,}?[.!?])(\s|$)/);
  return (m ? m[1] : t).replace(/\*\//g, '* /');
};

// ---------- models ----------
const renames = {
  CurrentlyPlayingContextObject: 'PlaybackState',
  CurrentlyPlayingItemObject: 'CurrentlyPlaying',
  PlaylistTrackObject: 'PlaylistItem',
  PlaylistCatalogTrackObject: 'PlaylistCatalogTrack',
  PlaylistTracksRefObject: 'PlaylistItemsRef',
  DisallowsObject: 'DisallowedActions',
  PagingFeaturedPlaylistObject: 'FeaturedPlaylists',
};
const modelName = (n) => renames[n] ?? n.replace(/Object$/, '');
const hidden = (n) => /Base$/.test(n) || n === 'EpisodeFields' || n === 'PlaylistCatalogTrackObject';

// Spotify's spec omits `required` on most schemas, so these lists record what responses really omit or null.
const optionalFields = new Set(['available_markets', 'is_playable', 'linked_from', 'restrictions', 'resume_point',
  'primary_color', 'video_thumbnail', 'smart_shuffle', 'supports_volume', 'account_id', 'edition', 'language',
  'CursorPagingObject.total', 'PlaylistObject.items', 'SimplifiedPlaylistObject.items', 'PrivateUserObject.images',
  'PublicUserObject.images', 'CurrentlyPlayingItemObject.actions', 'FollowersObject.href']);
const allOptional = new Set(['DisallowsObject', 'ExternalIdObject', 'CursorObject', 'TrackRestrictionObject',
  'AlbumRestrictionObject', 'EpisodeRestrictionObject', 'ChapterRestrictionObject']);
const nullableFields = new Set(['PlaylistObject.images', 'PlaylistObject.public', 'PlaylistObject.description',
  'SimplifiedPlaylistObject.images', 'SimplifiedPlaylistObject.public', 'SimplifiedPlaylistObject.description',
  'PrivateUserObject.display_name', 'PrivateUserObject.images', 'PublicUserObject.images', 'QueueObject.currently_playing',
  'CursorPagingObject.next', 'CursorPagingObject.cursors', 'CursorObject.after', 'CursorObject.before',
  'PlaylistTrackObject.added_at', 'PlaylistTrackObject.added_by']);
const typeOverrides = {
  'CurrentlyPlayingContextObject.repeat_state': "'off' | 'track' | 'context'",
  'CurrentlyPlayingItemObject.currently_playing_type': "'track' | 'episode' | 'ad' | 'unknown'",
  'SimplifiedTrackObject.type': "'track'",
  'PlaylistObject.type': "'playlist'",
  'SimplifiedPlaylistObject.type': "'playlist'",
  'PrivateUserObject.type': "'user'",
  'CopyrightObject.type': "'C' | 'P'",
};

const schemas = B.components.schemas;
const isNull = (x) => refName(x) === 'UnavailableBatchItem' || (x.enum?.length === 1 && x.enum[0] === null);

function pageOf(x) {
  const s = refName(x) ? schemas[refName(x)] : x;
  if (!s?.allOf) return undefined;
  const base = s.allOf.map(refName).find((n) => n === 'PagingObject' || n === 'CursorPagingObject');
  if (!base) return undefined;
  const items = s.allOf.find((p) => p.properties?.items).properties.items.items;
  return { kind: base === 'PagingObject' ? 'Page' : 'CursorPage', item: ts(items) };
}

function ts(x) {
  if (!x) return 'unknown';
  if (isNull(x)) return 'null';
  let t;
  const page = pageOf(x);
  const ref = refName(x);
  if (page) t = `${page.kind}<${page.item}>`;
  else if (ref) t = ref === 'PlaylistCatalogTrackObject' ? 'Track' : modelName(ref);
  else if (x.enum) t = union(x.enum.map(lit));
  else if (x.oneOf || x.anyOf) t = union((x.oneOf ?? x.anyOf).map(ts));
  else if (x.allOf) {
    const r = x.allOf.find((p) => p.$ref);
    t = r && x['x-spotify-docs-type'] ? ts(r) : x.allOf.map(ts).join(' & ');
  } else if (x.type === 'array') t = arr(ts(x.items));
  else if (x.properties) t = `{ ${Object.entries(x.properties).map(([k, v]) => `${k}: ${ts(v)}`).join('; ')} }`;
  else t = { integer: 'number', number: 'number', string: 'string', boolean: 'boolean', object: 'Record<string, unknown>' }[x.type] ?? 'unknown';
  return x.nullable && !t.endsWith('null') ? `${t} | null` : t;
}

function fieldsOf(d, name) {
  const s = d.components.schemas[name];
  const out = {};
  for (const part of s ? s.allOf ?? [s] : []) {
    if (part.$ref) { Object.assign(out, fieldsOf(d, refName(part))); continue; }
    for (const [k, v] of Object.entries(part.properties ?? {})) out[k] = { v, key: `${name}.${k}`, owner: name, listed: !part.required || part.required.includes(k) };
  }
  return out;
}

let models = `export interface Page<T> {
  href: string;
  limit: number;
  next: string | null;
  offset: number;
  previous: string | null;
  total: number;
  items: T[];
}

export interface CursorPage<T> {
  href: string;
  limit: number;
  next: string | null;
  cursors: Cursor | null;
  total?: number;
  items: T[];
}

`;
for (const [name, s] of Object.entries(schemas)) {
  if (hidden(name) || ['UnavailableBatchItem', 'PagingObject', 'CursorPagingObject', 'ErrorObject'].includes(name) || pageOf(s)) continue;
  const out = modelName(name);
  if (!s.properties && !s.allOf) { models += `export type ${out} = ${ts(s)};\n\n`; continue; }
  const personal = P.components.schemas[name];
  const shared = fieldsOf(P, name);
  const lines = [];
  for (const [k, { v, key, owner, listed }] of Object.entries(fieldsOf(B, name))) {
    const businessOnly = personal && !(k in shared);
    const optional = businessOnly || v.deprecated || allOptional.has(owner) || optionalFields.has(k) || optionalFields.has(key) || !listed;
    let t = typeOverrides[key] ?? ts(v);
    if (nullableFields.has(key) && !t.endsWith('null')) t += ' | null';
    const note = v.deprecated ? '@deprecated' : businessOnly ? 'Business tier only.' : '';
    if (note) lines.push(`  /** ${note} */`);
    lines.push(`  ${k}${optional ? '?' : ''}: ${t};`);
  }
  models += `export interface ${out} {\n${lines.join('\n')}\n}\n\n`;
}

// ---------- operations ----------
const specOp = (d, key) => { const [m, p] = key.split(' '); return d.paths[p]?.[m.toLowerCase()]; };
const params = (d, o) => (o?.parameters ?? []).map((q) => deref(d, q));
const responseSchema = (d, o) => {
  const code = Object.keys(o.responses).find((c) => c.startsWith('2'));
  return deref(d, o.responses[code]).content?.['application/json']?.schema;
};
const maxIds = (q) => Number((q.description ?? q.schema.description ?? '').match(/Maximum:? ?(\d+)/i)?.[1]);

const listEnums = {
  include_groups: ['album', 'single', 'appears_on', 'compilation'],
  additional_types: ['track', 'episode'],
};
const enums = {
  time_range: ['long_term', 'medium_term', 'short_term'],
  'player.repeat.state': ['track', 'context', 'off'],
};
const bounds = { volume_percent: [0, 100], position_ms: [0], range_start: [0], insert_before: [0], range_length: [1], position: [0] };
const argNames = { q: 'query', device_ids: 'deviceId', items: 'uris', range_start: 'rangeStart', insert_before: 'insertBefore', position_ms: 'positionMs', volume_percent: 'percent' };

const covered = new Set();
const ops = [];
for (const [name, def] of Object.entries(operations)) {
  const per = specOp(P, def.op);
  const bus = specOp(B, def.op);
  const d = per ? P : B;
  const o = per ?? bus;
  if (!o) throw new Error(`${name}: ${def.op} is not in the spec`);
  covered.add(def.op);
  const [method, path] = def.op.split(' ');
  const busParams = params(B, bus);
  const content = o.requestBody ? deref(d, o.requestBody).content : {};
  const bodySchema = deref(d, content['application/json']?.schema) ?? {};
  const bodyProps = bodySchema.properties ?? {};

  let all = [
    ...params(d, o).filter((q) => !(q.in === 'query' && q.name in bodyProps)).map((q) => ({
      name: q.name, in: q.in, required: !!q.required, schema: q.schema, desc: q.description ?? q.schema.description ?? '',
    })),
    ...Object.entries(bodyProps).map(([k, v]) => ({ name: k, in: 'body', required: !!bodySchema.required?.includes(k), schema: v, desc: v.description ?? '' })),
  ];
  if (content['image/jpeg']) all.push({ name: 'image', in: 'raw', required: true, schema: content['image/jpeg'].schema, desc: content['image/jpeg'].schema.description });
  all = all.filter((q) => !(q.name in (def.fixed ?? {})) && !def.omit?.includes(q.name) && (q.in === 'path' || !def.only || def.only.includes(q.name)));
  const argList = def.args ?? all.filter((q) => q.required && !q.name.startsWith('seed_')).map((q) => q.name);

  const op = { name, method, path, args: [], query: [], body: [] };
  if (def.fixed) {
    op.fixed = def.fixed;
    op.query.push(...Object.keys(def.fixed).filter((k) => !path.includes(`{${k}}`)));
  }
  if (def.ref) op.ref = def.ref;
  if (def.uri) op.uri = def.uri;
  if (!per) op.businessOnly = true;
  if (def.unsafe) op.unsafe = true;
  if (def.coalesce) op.coalesce = def.coalesce;
  op.cache = path.startsWith('/me/player') && !path.endsWith('recently-played') ? 'none'
    : /^\/(albums|artists|tracks|shows|episodes|audiobooks|chapters|audio-|browse|markets|recommendations)/.test(path) ? 'catalog' : 'user';

  for (const q of all) {
    const s = q.schema;
    const positional = argList.includes(q.name);
    if (q.name.startsWith('seed_')) q.required = false;
    if (positional) q.required = true;
    const en = enums[`${name}.${q.name}`] ?? enums[q.name] ?? s.enum;
    const list = listEnums[q.name] ?? s.items?.enum ?? (q.name.startsWith('seed_') ? [] : undefined);
    let json = { type: s.type ?? 'string' };
    if (en) { q.ts = union(en.map(lit)); json.enum = en; }
    else if (list) {
      q.ts = list.length ? `${union(list.map(lit))} | readonly (${union(list.map(lit))})[]` : 'string | readonly string[]';
      json = { type: 'array', items: list.length ? { type: 'string', enum: list } : { type: 'string' } };
      if (def.single) { q.ts = 'T'; json = json.items; }
    } else if (q.name === 'ids' || q.name === 'uris' || (q.name === 'items' && q.in === 'body')) {
      q.ts = 'readonly string[]'; json = { type: 'array', items: { type: 'string' } };
    } else if (q.name === 'device_ids') { q.ts = 'string'; json = { type: 'string' }; }
    else if (q.name === 'offset' && q.in === 'body') {
      q.ts = 'number | { position: number } | { uri: string }';
      json = { anyOf: [{ type: 'integer', minimum: 0 }, { type: 'object', properties: { position: { type: 'integer' }, uri: { type: 'string' } } }] };
    } else if (q.in === 'raw') { q.ts = 'string | Uint8Array'; json = { type: 'string' }; }
    else q.ts = ts(s);
    const [min, max] = bounds[q.name] ?? [s.minimum, s.maximum];
    if (min !== undefined) json.minimum = min;
    const bmax = busParams.find((b) => b.name === q.name)?.schema.maximum;
    if (max !== undefined || bmax !== undefined) json.maximum = Math.max(max ?? 0, bmax ?? 0);
    q.json = json;
    q.text = firstSentence(q.desc);
    if (json.type === 'array') q.text = q.text.replace(/^A (comma[- ]separated list|JSON array) of (the )?/i, 'List of ').replace(/\s*Maximum:? ?\d+ \w+\.?/i, '');
    if (q.name === 'device_ids') q.text = 'The ID of the device to transfer playback to.';
    if (q.in === 'raw') q.text = 'Base64-encoded JPEG, at most 256 KB once encoded.';
    if (name === 'player.play' && q.name === 'position_ms') q.text = 'Position in milliseconds to start playback at.';
    if (name === 'playlists.replaceItems' && q.name === 'uris') q.text = 'The new contents of the playlist. An empty list clears it.';
    if (q.name === 'public') q.text = 'Whether the playlist is public.';
    if (q.name === 'collaborative') q.text = 'Whether others can modify the playlist. Requires `public: false`.';
    if (q.name === 'volume_percent') q.text = 'Volume from 0 to 100.';
    q.max = max;
    q.bmax = bmax;

    if (q.in === 'query') op.query.push(q.name);
    if (q.in === 'body') op.body.push(q.name);
    if (q.in === 'raw') op.raw = 'image/jpeg';
    if (q.in === 'query' && (q.name === 'ids' || q.name === 'uris')) {
      const b = busParams.find((x) => x.name === q.name);
      op.chunk = { param: q.name, size: [maxIds(q), maxIds(b)] };
      if (!op.chunk.size[0] || !op.chunk.size[1]) throw new Error(`${name}: unknown batch size`);
    }
  }
  if (def.chunk) op.chunk = { param: def.chunk.param, size: [def.chunk.size, def.chunk.size] };
  op.args = argList.map((a) => { if (!all.some((q) => q.name === a)) throw new Error(`${name}: no param ${a}`); return a; });

  let res = responseSchema(d, o);
  if (def.unwrap) { res = (refName(res) ? schemas[refName(res)] : res).properties[def.unwrap]; op.unwrap = def.unwrap; }
  let returns;
  if (!res) { returns = 'void'; op.empty = true; }
  else if (op.chunk && method === 'GET') {
    if (res.type !== 'array') {
      op.unwrap = Object.keys(res.properties)[0];
      res = res.properties[op.unwrap];
    }
    returns = ts(res);
    if (!returns.includes('null') && op.unwrap) returns = `(${ts(res.items)} | null)[]`;
  } else if (name === 'search') {
    const pages = Object.entries(res.properties).filter(([k]) => k !== 'best_match');
    models += `export interface SearchPages {\n${pages.map(([k, v]) => `  ${k.slice(0, -1)}: ${pageOf(v).item};`).join('\n')}\n}\n\n`;
    models += `export type SearchType = keyof SearchPages;\n\nexport type BestMatch = ${ts(res.properties.best_match.properties.items.items)};\n\n`;
    models += `export type SearchResult<T extends SearchType = SearchType> = { [K in T as \`\${K}s\`]: Page<SearchPages[K]> } & { best_match?: { items: BestMatch[] } };\n\n`;
    returns = 'SearchResult<T>';
  } else if (def.single) returns = 'Page<SearchPages[T]>';
  else if (res.properties?.snapshot_id) returns = 'Snapshot';
  else returns = def.returns ?? ts(res);
  if (o.responses['204'] && res) returns += ' | null';

  const limit = all.find((q) => q.name === 'limit');
  const pm = returns.match(/^(Page|CursorPage)<(.+)>$/);
  if (pm) {
    op.page = { limit: [limit.max, limit.bmax] };
    if (pm[1] === 'CursorPage') op.page.cursor = true;
    const off = all.find((q) => q.name === 'offset');
    if (off?.max !== undefined) op.page.maxOffset = off.max;
    if (def.single) op.page.byType = true;
  }
  if (limit && !op.page) op.maxLimit = [limit.max, limit.bmax];
  if (!op.query.length) delete op.query;
  if (!op.body.length) delete op.body;

  const raw = responseSchema(d, o);
  const scopes = (o.security ?? []).map((s) => s.oauth_2_0 ?? []).filter((s) => s.length);
  ops.push({
    op, returns, raw, page: pm && { kind: pm[1], item: pm[2] },
    summary: def.summary ?? clean(o.summary), desc: clean(o.description), deprecated: !!o.deprecated,
    scopes, user: path.startsWith('/me') || scopes.length > 0,
    args: argList.map((a) => all.find((q) => q.name === a)),
    options: all.filter((q) => !argList.includes(q.name)),
  });
}
for (const d of [P, B]) for (const [p, ms] of Object.entries(d.paths)) for (const [m, o] of Object.entries(ms)) {
  if (!o.deprecated && !covered.has(`${m.toUpperCase()} ${p}`)) throw new Error(`Unmapped operation ${m.toUpperCase()} ${p}`);
}

models += `export interface Snapshot {\n  snapshot_id: string;\n}\n\n`;
const scopeNames = Object.keys(B.components.securitySchemes.oauth_2_0.flows.authorizationCode.scopes).sort();
models += `export type Scope =\n${scopeNames.map((s) => `  | '${s}'`).join('\n')};\n`;

// ---------- api ----------
const argName = (q) => (q.in === 'path' ? 'id' : argNames[q.name] ?? camel(q.name));
const ret = (e, partial) => {
  const wrap = (t) => (partial ? `DeepPartial<${t}>` : t);
  if (e.page) return e.page.kind === 'Page' ? `PagedRequest<${wrap(e.page.item)}>` : `PagedRequest<${e.page.item}, CursorPage<${e.page.item}>>`;
  return `Promise<${wrap(e.returns)}>`;
};
const doc = (e, ind) => {
  const bits = [e.summary.replace(/\.?$/, '.')];
  if (e.op.businessOnly) bits.push('Business tier only.');
  if (e.deprecated) bits.push('@deprecated');
  return `${ind}/** ${bits.join(' ')} */\n`;
};
const optType = (e) => (e.options.length ? `${pascal(e.op.name)}Options` : 'CallOptions');
const sig = (e) => {
  const g = e.op.path === '/search' ? '<T extends SearchType>' : '';
  const a = e.args.map((q) => `${argName(q)}: ${q.ts}`);
  return (o = `${optType(e)}`, opt = true) => `${g}(${[...a, `options${opt ? '?' : ''}: ${o}`].join(', ')})`;
};

let api = `import type * as M from './models.js';\n`;
let body = '';
const used = new Set(['SearchType']);
const track = (s) => { for (const w of s.match(/\b[A-Z]\w+/g) ?? []) used.add(w); return s; };
for (const e of ops) {
  if (!e.options.length) continue;
  body += `export interface ${optType(e)} extends CallOptions {\n${e.options.map((q) => `  ${q.name}?: ${track(q.ts)};`).join('\n')}\n}\n\n`;
}
const groups = {};
for (const e of ops) {
  const [ns, fn] = e.op.name.includes('.') ? e.op.name.split('.') : ['', e.op.name];
  (groups[ns] ??= []).push({ ...e, fn });
}
const members = (list) => list.map((e) => {
  const s = sig(e);
  let out = doc(e, '  ');
  if (e.options.some((q) => q.name === 'fields')) {
    out += `  ${e.fn}${s(`${optType(e)} & { fields: string }`, false)}: ${track(ret(e, true))};\n`;
    out += `  ${e.fn}${s(`${optType(e)} & { fields?: undefined }`)}: ${track(ret(e))};\n`;
    out += `  ${e.fn}${s()}: ${track(ret(e, true))};\n`;
  } else if (e.op.name === 'search') {
    out += `  search<T extends SearchType>(query: string, types: T | readonly T[], options?: SearchOptions): ${track('Promise<SearchResult<T>>')};\n`;
  } else out += `  ${e.fn}${s()}: ${track(ret(e))};\n`;
  return out;
}).join('');
for (const [ns, list] of Object.entries(groups)) if (ns) body += `export interface ${pascal(ns)}Api {\n${members(list)}}\n\n`;
body += `export interface SpotifyApi {\n${Object.keys(groups).filter(Boolean).map((ns) => `  readonly ${ns}: ${pascal(ns)}Api;`).join('\n')}\n${members(groups[''])}}\n`;
const exported = new Set([...models.matchAll(/export (?:interface|type) (\w+)/g)].map((m) => m[1]));
api = `import type { CallOptions, DeepPartial, PagedRequest } from '../client.js';\nimport type { ${[...used].filter((u) => exported.has(u)).sort().join(', ')} } from './models.js';\n\n${body}`;

const table = `import type { Operation } from '../operations.js';\n\nexport const operations: Record<string, Operation> = {\n${ops.map((e) => `  '${e.op.name}': ${JSON.stringify(e.op)},`).join('\n')}\n};\n`;

const catalog = ops.map((e) => ({
  name: e.op.name, summary: e.summary, method: e.op.method, path: e.op.path,
  write: e.op.method !== 'GET', user: e.user, scopes: e.scopes,
  ...(e.op.businessOnly && { businessOnly: true }), ...(e.deprecated && { deprecated: true }),
  ...(e.page && { paged: true }),
  args: e.op.args,
  input: {
    type: 'object',
    properties: Object.fromEntries([...e.args, ...e.options].map((q) => [q.name, { ...q.json, description: q.text }])),
    required: e.op.args,
    additionalProperties: false,
  },
}));
const cat = `import type { OperationInfo } from '../operations.js';\n\nexport const catalog: OperationInfo[] = [\n${catalog.map((c) => `  ${JSON.stringify(c)},`).join('\n')}\n];\n`;

// ---------- docs ----------
const cell = (s) => s.replace(/\|/g, '\\|');
const sample = (e, q) => {
  if (q.json.type === 'array') {
    const v = q.json.items.enum?.[0] ?? (e.op.uri ? `spotify:${e.op.uri === 'any' ? 'track' : e.op.uri}:11dFghVXANMlKmJXsNCbNl` : String(q.schema.example ?? '').split(',')[0]);
    return `[${lit(v)}]`;
  }
  if (q.json.enum) return lit(q.json.enum[0]);
  if (q.in === 'raw') return 'jpegBytes';
  if (q.name === 'name') return "'Road trip'";
  if (q.name === 'q') return "'Daft Punk'";
  return lit(q.schema.example ?? (q.json.type === 'integer' ? 0 : q.json.type === 'boolean' ? true : 'id'));
};
let md = `# API reference\n\nGenerated from Spotify's OpenAPI specs. ${ops.length} methods cover every current operation in the Personal and Business tiers.\n\n`
  + 'Every `id` accepts a bare ID, a `spotify:` URI or an `open.spotify.com` link. Every method also accepts the [call options](./performance.md#call-options) `signal`, `timeoutMs` and `cache`.\n\n'
  + 'Methods returning `PagedRequest` can be awaited for one page, iterated with `for await`, or collected with `.all()`. See [Pagination](./usage.md#pagination).\n\n';
md += Object.keys(groups).map((ns) => `- [${ns || 'search'}](#${ns || 'search'})`).join('\n') + '\n';
for (const [ns, list] of Object.entries(groups)) {
  md += `\n## ${ns || 'search'}\n`;
  for (const e of list) {
    md += `\n### ${e.op.name}\n\n${e.summary.replace(/\.?$/, '.')}`;
    const extra = firstSentence(e.desc);
    if (extra && extra.toLowerCase().replace(/\W/g, '') !== e.summary.toLowerCase().replace(/\W/g, '')) md += ` ${extra}`;
    md += `\n\n\`\`\`ts\nawait spotify.${e.op.name}(${e.args.map((q) => sample(e, q)).join(', ')}); // ${ret(e).replace(/^Promise<(.*)>$/, '$1')}\n\`\`\`\n\n`;
    const facts = [`\`${e.op.method} ${e.op.path}\``];
    if (e.scopes.length) facts.push(`Scopes: ${e.scopes.map((s) => s.map((x) => `\`${x}\``).join(' + ')).join(' or ')}`);
    else if (e.user) facts.push('Needs a user token');
    if (e.op.businessOnly) facts.push('**Business tier only**');
    if (e.deprecated) facts.push('**Deprecated by Spotify**');
    if (e.op.chunk) {
      const [a, b] = e.op.chunk.size;
      facts.push(`Any length, sent ${a === b ? a : `${a} (Business: ${b})`} per request`);
    }
    md += facts.join(' · ') + '\n';
    const rows = [...e.args, ...e.options];
    if (rows.length) {
      md += '\n| Name | Type | Description |\n| --- | --- | --- |\n';
      for (const q of rows) {
        const isArg = e.args.includes(q);
        let t = q.ts === 'T' ? 'SearchType' : q.ts.replace(/<T>/g, '');
        let desc = q.text;
        if (q.name === 'limit' && q.max) desc += ` Max ${q.max}${q.bmax !== q.max ? ` (Business: ${q.bmax})` : ''}.`;
        md += `| \`${isArg ? argName(q) : q.name}\`${isArg ? '' : ' *(option)*'} | \`${cell(t)}\` | ${cell(desc)} |\n`;
      }
    }
  }
}

// ---------- fixtures ----------
const fixtures = {};
function sampleOf(x, depth = 0) {
  if (!x || isNull(x)) return null;
  const ref = refName(x);
  if (ref) {
    const s = schemas[ref];
    if (!s.properties && !s.allOf) return sampleOf(s, depth);
    if (pageOf(x) || hidden(ref)) return sampleOf(s, depth);
    const n = modelName(ref);
    if (!(n in fixtures)) { fixtures[n] = null; fixtures[n] = objectSample(ref); }
    return { $: n };
  }
  if (x.oneOf || x.anyOf) return sampleOf((x.oneOf ?? x.anyOf)[0], depth);
  const page = pageOf(x);
  if (page) return { $page: page.kind, item: sampleOf(x.allOf.find((p) => p.properties?.items).properties.items.items, depth) };
  if (x.allOf) return Object.assign({}, ...x.allOf.map((p) => sampleOf(p, depth)));
  if (x.enum) return x.enum[0];
  if (x.type === 'array') return [sampleOf(x.items, depth + 1)];
  if (x.properties) return Object.fromEntries(Object.entries(x.properties).map(([k, v]) => [k, sampleOf(v, depth + 1)]));
  if (x.example !== undefined) return typeof x.example === 'string' ? x.example.trim() : x.example;
  return { integer: 1, number: 0.5, boolean: false, string: x.format === 'date-time' ? '2026-01-01T00:00:00Z' : '' }[x.type] ?? null;
}
const defaults = { name: 'Sample', display_name: 'Sample User', description: 'Sample description', html_description: '<p>Sample description</p>',
  duration_ms: 180000, release_date: '2026-01-01', release_date_precision: 'day', is_playable: true, is_playing: true, is_active: true,
  supports_volume: true, public: true, snapshot_id: 'snapshot1', media_type: 'audio', publisher: 'Sample Publisher', label: 'Sample Label',
  volume_percent: 50, progress_ms: 30000, timestamp: 1767225600000, added_at: '2026-01-01T00:00:00Z', played_at: '2026-01-01T00:00:00Z',
  text: '2026 Sample', spotify: 'https://open.spotify.com/', total: 1, total_tracks: 1, total_episodes: 1, total_chapters: 1 };
function objectSample(name) {
  const out = {};
  for (const [k, { v, key, owner, listed }] of Object.entries(fieldsOf(B, name))) {
    if (v.deprecated || !listed || allOptional.has(owner) || (P.components.schemas[name] && !(k in fieldsOf(P, name))) || ['restrictions', 'linked_from', 'available_markets', 'primary_color', 'video_thumbnail', 'edition'].includes(k)) continue;
    let val = sampleOf(v);
    if (val === '' || val === 1 || val === false) val = defaults[k] ?? val;
    if (typeOverrides[key]) val = typeOverrides[key].split(' | ')[0].replace(/'/g, '');
    if (k === 'languages') val = ['en'];
    out[k] = val;
  }
  if (name === 'DeviceObject') Object.assign(out, { id: 'device1', type: 'Computer' });
  if (name === 'ContextObject') Object.assign(out, { type: 'album' });
  return out;
}
const responses = {};
for (const e of ops) {
  const k = `${e.op.method} ${e.op.path}`;
  if (e.raw && !(k in responses)) responses[k] = sampleOf(e.raw);
}
const names = Object.keys(fixtures).sort();
const fx = `import type * as M from './models.js';\n\nexport interface Models {\n${names.map((n) => `  ${n}: M.${n};`).join('\n')}\n}\n\nexport const fixtures: Record<string, Record<string, unknown>> = ${JSON.stringify(fixtures)};\n\nexport const responses: Record<string, unknown> = ${JSON.stringify(responses)};\n`;

const outputs = {
  'src/generated/fixtures.ts': fx,
  'src/generated/models.ts': models,
  'src/generated/api.ts': api,
  'src/generated/operations.ts': table,
  'src/generated/catalog.ts': cat,
  'docs/api.md': md,
};
let stale = false;
for (const [f, c] of Object.entries(outputs)) {
  if (!process.argv.includes('--check')) writeFileSync(f, c);
  else if (!existsSync(f) || readFileSync(f, 'utf8').replace(/\r\n/g, '\n') !== c) { console.error(`${f} is stale: run npm run generate`); stale = true; }
}
if (stale) process.exit(1);
