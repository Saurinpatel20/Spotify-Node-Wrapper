import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SpotifyClient, SpotifyError, TokenManager, memoryStore, tokenStore, parseSpotifyRef, toId, watchPlayback, completeAuthorization, createAuthorizationRequest } from 'spotify-node-wrapper';
import { createMockSpotify } from 'spotify-node-wrapper/testing';
import { operations, runOperation } from 'spotify-node-wrapper/tools';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function stub(handler, options = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    const call = { url: new URL(url), method: init.method ?? 'GET', headers: init.headers, body: init.body, signal: init.signal };
    calls.push(call);
    const out = await handler(call, calls.length);
    return out instanceof Response ? out : Response.json(out);
  };
  return { calls, fetch, client: new SpotifyClient({ auth: 't', fetch, retry: { baseDelayMs: 1 }, ...options }) };
}
const err = (status, extra = {}, headers = {}) => Response.json({ error: { status, message: 'nope', ...extra } }, { status, headers });
const ids = (n) => Array.from({ length: n }, (_, i) => `id${i}`);
const batch = ({ url }) => url.pathname === '/v1/tracks'
  ? { tracks: url.searchParams.get('ids').split(',').map((id) => (id === 'missing' ? null : { id })) }
  : { id: url.pathname.split('/').pop() };

test('parses IDs, URIs and links and rejects mismatches', () => {
  assert.deepEqual(parseSpotifyRef('https://open.spotify.com/intl-de/track/abc?si=1'), { type: 'track', id: 'abc' });
  assert.deepEqual(parseSpotifyRef('spotify:user:me:playlist:xyz'), { type: 'playlist', id: 'xyz' });
  assert.equal(toId('spotify:show:abc', 'audiobook'), 'abc');
  assert.throws(() => toId('spotify:album:abc', 'track'), { code: 'invalid_argument' });
  assert.throws(() => toId('../me', 'track'), { code: 'invalid_argument' });
});

test('every operation produces a request the API contract accepts', async () => {
  const mock = createMockSpotify({ client: { tier: 'business' } });
  const sample = (k, s) => s.enum?.[0] ?? (s.type === 'array' ? [s.items.enum?.[0] ?? (k === 'ids' ? 'abc' : 'spotify:track:abc')] : s.type === 'integer' ? 1 : s.type === 'boolean' ? true : k === 'id' ? 'abc' : 'spotify:track:abc');
  for (const op of operations) {
    const input = Object.fromEntries(op.args.map((k) => [k, sample(k, op.input.properties[k])]));
    if (op.args[0]?.endsWith('id') && op.name !== 'player.transfer') input[op.args[0]] = 'abc';
    await runOperation(mock.client, op.name, input);
  }
  assert.equal(mock.requests.length, operations.length);
});

test('encodes wire formats', async () => {
  const { client, calls } = stub(({ method }) => (method === 'GET' ? { artists: { items: [] } } : new Response('opaque', { status: 200 })));
  await client.me.followedArtists();
  await client.player.enqueue('https://open.spotify.com/episode/e1', { device_id: 'd' });
  await client.player.play();
  await client.player.play({ context_uri: 'https://open.spotify.com/album/a1', offset: 2 });
  await client.player.transfer('d1', { play: true });
  await client.playlists.setCover('p', new Uint8Array([1, 2, 3]));
  assert.equal(calls[0].url.search, '?type=artist');
  assert.equal(calls[0].headers['content-type'], undefined);
  assert.equal(calls[1].url.searchParams.get('uri'), 'spotify:episode:e1');
  assert.equal(calls[2].body, undefined);
  assert.deepEqual(JSON.parse(calls[3].body), { context_uri: 'spotify:album:a1', offset: { position: 2 } });
  assert.deepEqual(JSON.parse(calls[4].body), { device_ids: ['d1'], play: true });
  assert.equal(calls[5].body, 'AQID');
});

test('getMany chunks per tier, dedupes and keeps order', async () => {
  const list = [...ids(120), 'id0', 'missing'];
  const { client, calls } = stub(batch);
  const out = await client.tracks.getMany(list);
  assert.equal(calls.length, 2);
  assert.deepEqual(out.map((t) => t?.id ?? null), [...ids(120), 'id0', null]);
  const biz = stub(batch, { tier: 'business' });
  await biz.client.tracks.getMany(ids(120));
  assert.equal(biz.calls.length, 3);
});

test('concurrent single lookups share one batch request', async () => {
  const { client, calls } = stub(batch);
  const [a, b, a2, missing] = await Promise.allSettled(['a', 'b', 'a', 'missing'].map((id) => client.tracks.get(id)));
  assert.equal(calls.length, 1);
  assert.equal(b.value.id, 'b');
  assert.notEqual(a.value, a2.value);
  assert.equal(missing.reason.code, 'not_found');
  await client.tracks.get('c');
  assert.equal(calls[1].url.pathname, '/v1/tracks/c');
});

test('a malformed ID in an automatic batch fails alone', async () => {
  const { client } = stub((c) => (c.url.search.includes('bad') || c.url.pathname.endsWith('bad') ? err(400) : batch(c)));
  const [ok, bad] = await Promise.allSettled([client.tracks.get('a'), client.tracks.get('bad')]);
  assert.equal(ok.value.id, 'a');
  assert.equal(bad.reason.code, 'bad_request');
});

test('long playlist writes are split in order', async () => {
  const { client, calls } = stub((_, n) => ({ snapshot_id: `s${n}` }));
  assert.deepEqual(await client.playlists.addItems('p', ids(150), { position: 5 }), { snapshot_id: 's2' });
  assert.deepEqual(calls.map((c) => JSON.parse(c.body).position), [5, 105]);
  await client.playlists.replaceItems('p', ids(150));
  assert.deepEqual(calls.slice(2).map((c) => c.method), ['PUT', 'POST']);
  await client.playlists.removeItems('p', ids(150), { snapshot_id: 's0' });
  assert.deepEqual(calls.slice(4).map((c) => JSON.parse(c.body).snapshot_id), ['s0', 's5']);
});

const paged = (total) => async ({ url }) => {
  const limit = Number(url.searchParams.get('limit') ?? 20), offset = Number(url.searchParams.get('offset') ?? 0);
  await wait(offset === 50 ? 10 : 1);
  const next = new URL(url); next.searchParams.set('offset', offset + limit);
  return { href: url.href, limit, offset, total, next: offset + limit < total ? next.href : null, items: ids(total).slice(offset, offset + limit) };
};

test('pagination is lazy, ordered and respects limits', async () => {
  const { client, calls } = stub(paged(230));
  const req = client.library.tracks();
  assert.equal(calls.length, 0);
  assert.deepEqual(await req.all(), ids(230));
  assert.equal(calls.length, 5);
  calls.length = 0;
  assert.deepEqual(await client.library.tracks().all({ maxItems: 60 }), ids(60));
  assert.equal(calls.length, 2);
  calls.length = 0;
  await client.artists.albums('a').all({ maxItems: 30 });
  assert.ok(calls.every((c) => c.url.searchParams.get('limit') === '10'));
  const seen = [];
  for await (const x of client.library.tracks({ limit: 10 })) { seen.push(x); if (seen.length === 15) break; }
  assert.deepEqual(seen, ids(15));
});

test('search pagination drops nulls and stops at the offset cap', async () => {
  const { client, calls } = stub(async (c) => { const p = await paged(5000)(c); return { tracks: { ...p, items: [null, ...p.items.slice(1)] } }; });
  const out = await client.searchAll('q', 'track').all();
  assert.equal(Math.max(...calls.map((c) => Number(c.url.searchParams.get('offset') ?? 0))), 1000);
  assert.equal(out.length, 101 * 9);
});

test('cursor pagination follows next links and refuses foreign hosts', async () => {
  const { client } = stub(({ url }) => ({ artists: url.searchParams.get('after') ? { items: [2], next: null } : { items: [1], next: 'https://api.spotify.com/v1/me/following?type=artist&after=x' } }));
  assert.deepEqual(await client.me.followedArtists().all(), [1, 2]);
  const evil = stub(() => ({ items: [1], next: 'https://evil.example/v1/x' }));
  await assert.rejects(evil.client.library.tracks().all(), { code: 'invalid_argument' });
  assert.ok(evil.calls.every((c) => c.url.host === 'api.spotify.com'));
});

test('retries safe requests but never replays POST', async () => {
  const flaky = stub((_, n) => (n < 3 ? err(503) : { id: 'a' }));
  assert.equal((await flaky.client.artists.get('a')).id, 'a');
  const post = stub(() => err(503));
  await assert.rejects(post.client.player.next(), { code: 'server_error' });
  assert.equal(post.calls.length, 1);
  const net = stub(() => { throw new TypeError('reset'); });
  await assert.rejects(net.client.playlists.reorderItems('p', 0, 2), { code: 'network_error' });
  assert.equal(net.calls.length, 1);
});

test('rate limits pause the client and quota errors fail fast', async () => {
  const limited = stub((_, n) => (n === 1 ? err(429, {}, { 'retry-after': '0.05' }) : { at: Date.now() }));
  const start = Date.now();
  const first = limited.client.artists.get('a');
  await wait(10);
  const second = await limited.client.me.profile();
  await first;
  assert.ok(second.at - start >= 45);

  const long = stub(() => err(429, {}, { 'retry-after': '3600' }));
  await assert.rejects(long.client.me.profile(), { code: 'rate_limited', retryAfter: 3600 });
  await assert.rejects(long.client.artists.get('a'), { code: 'rate_limited' });
  assert.equal(long.calls.length, 1);

  const quota = stub(({ url }) => (url.pathname === '/v1/me' ? err(429, { reason: 'QUOTA_EXCEEDED' }, { 'retry-after': '600' }) : {}));
  await assert.rejects(quota.client.me.profile(), { code: 'quota_exceeded' });
  await assert.rejects(quota.client.me.profile(), { code: 'quota_exceeded' });
  await quota.client.artists.get('a');
  assert.equal(quota.calls.length, 2);
});

test('timeouts and cancellation', async () => {
  const hang = ({ signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason)));
  const slow = stub(hang, { retry: false });
  await assert.rejects(slow.client.me.profile({ timeoutMs: 10 }), { code: 'timeout' });

  const { client, calls } = stub(async ({ signal }) => { await wait(20); signal.throwIfAborted(); return { id: 'me' }; });
  const ac = new AbortController();
  const a = client.me.profile({ signal: ac.signal });
  const b = client.me.profile();
  await wait(5);
  ac.abort();
  await assert.rejects(a, { name: 'AbortError' });
  assert.equal((await b).id, 'me');
  assert.equal(calls.length, 1);

  const impatient = client.me.profile({ timeoutMs: 5 });
  const patient = client.me.profile();
  await assert.rejects(impatient, { code: 'timeout' });
  assert.equal((await patient).id, 'me');
});

test('cache isolates callers and is invalidated by writes', async () => {
  const { client, calls } = stub((_, n) => ({ n }), { cache: true });
  const one = await client.me.profile();
  one.n = 99;
  assert.equal((await client.me.profile()).n, 1);
  await client.artists.get('a');
  await client.player.state();
  await client.player.state();
  assert.equal(calls.length, 4);
  await client.library.save(['spotify:track:a']);
  await client.artists.get('a');
  assert.equal((await client.me.profile()).n, 6);
  assert.equal((await client.me.profile({ cache: 'reload' })).n, 7);
  await client.clearCache();
  assert.equal((await client.artists.get('a')).n, 8);
});

test('external caches require and honor a namespace', async () => {
  const store = memoryStore();
  assert.throws(() => new SpotifyClient({ auth: 't', cache: { store } }), { code: 'invalid_argument' });
  const a = stub(() => ({ id: 'a' }), { cache: { store, namespace: 'a' } });
  const b = stub(() => ({ id: 'b' }), { cache: { store, namespace: 'b' } });
  await a.client.me.profile();
  assert.equal((await b.client.me.profile()).id, 'b');
});

test('a failing cache does not fail a completed write', async () => {
  const down = () => { throw new Error('redis down'); };
  const { client } = stub(() => ({ snapshot_id: 's' }), { cache: { store: { get: down, set: down, delete: down }, namespace: 'a' } });
  assert.deepEqual(await client.playlists.addItems('p', ['a']), { snapshot_id: 's' });
});

function authServer(overrides = {}) {
  let n = 0;
  const grants = [];
  const fetch = async (url, init) => {
    if (url.includes('/api/token')) {
      const form = Object.fromEntries(new URLSearchParams(init.body));
      grants.push(form);
      await wait(5);
      n++;
      return overrides.token?.(form, n) ?? Response.json({ access_token: `a${n}`, expires_in: 3600 });
    }
    return overrides.api?.(init.headers.authorization) ?? Response.json({});
  };
  return { fetch, grants };
}

test('concurrent 401s trigger a single refresh and persist the token', async () => {
  const { fetch, grants } = authServer({ api: (h) => (h === 'Bearer old' ? err(401) : Response.json({})) });
  const store = tokenStore(memoryStore());
  await store.set({ access_token: 'old', refresh_token: 'r', expires_at: Date.now() + 3600e3 });
  const client = new SpotifyClient({ clientId: 'c', fetch, tokenStore: store });
  await Promise.all([client.me.profile(), client.artists.get('a'), client.player.devices()]);
  assert.equal(grants.length, 1);
  assert.equal(grants[0].client_id, 'c');
  const saved = await store.get();
  assert.deepEqual([saved.access_token, saved.refresh_token], ['a1', 'r']);
});

test('an expired refresh token is discarded without falling back to app auth', async () => {
  const { fetch, grants } = authServer({ token: () => Response.json({ error: 'invalid_grant' }, { status: 400 }) });
  const store = tokenStore(memoryStore());
  await store.set({ access_token: 'old', refresh_token: 'r', expires_at: 0 });
  const m = new TokenManager({ clientId: 'c', clientSecret: 's', fetch, store });
  await assert.rejects(m.getToken(), { code: 'reauth_required' });
  await assert.rejects(m.getToken(), { code: 'reauth_required' });
  assert.equal(await store.get(), null);
  assert.equal(grants.length, 1);
});

test('adopts a refresh token rotated by another process', async () => {
  const store = tokenStore(memoryStore());
  await store.set({ access_token: 'old', refresh_token: 'r1', expires_at: 0 });
  const { fetch } = authServer({ token: async () => {
    await store.set({ access_token: 'other', refresh_token: 'r2', expires_at: Date.now() + 3600e3 });
    return Response.json({ error: 'invalid_grant' }, { status: 400 });
  } });
  assert.equal(await new TokenManager({ clientId: 'c', fetch, store }).getAccessToken(), 'other');
});

test('an empty per-user store never falls back to the environment refresh token', async (t) => {
  process.env.SPOTIFY_REFRESH_TOKEN = 'owner';
  t.after(() => { delete process.env.SPOTIFY_REFRESH_TOKEN; });
  const { fetch, grants } = authServer();
  await assert.rejects(new TokenManager({ clientId: 'c', fetch, store: tokenStore(memoryStore()), requireUser: true }).getToken(), { code: 'reauth_required' });
  assert.equal(grants.length, 0);
});

test('deleting the stored token signs out a running client', async () => {
  const { fetch, grants } = authServer();
  const store = tokenStore(memoryStore());
  await store.set({ access_token: 'old', refresh_token: 'r', expires_at: 0 });
  const m = new TokenManager({ clientId: 'c', fetch, store });
  await m.getToken();
  await store.delete();
  m.invalidate();
  await assert.rejects(m.getToken(), { code: 'reauth_required' });
  assert.equal(await store.get(), null);
  assert.equal(grants.length, 1);
});

test('a failed token save is retried without minting again', async () => {
  const { fetch, grants } = authServer();
  let saves = 0;
  const m = new TokenManager({ clientId: 'c', clientSecret: 's', fetch, onToken: () => { if (++saves === 1) throw new Error('disk'); } });
  await assert.rejects(m.getToken(), /disk/);
  assert.equal(await m.getAccessToken(), 'a1');
  assert.deepEqual([grants.length, saves], [1, 2]);
});

test('PKCE callback checks state before exchanging the code', async () => {
  const { fetch, grants } = authServer();
  const o = { clientId: 'c', redirectUri: 'https://app.example/cb', fetch };
  const req = await createAuthorizationRequest({ ...o, scopes: ['user-top-read'] });
  await assert.rejects(completeAuthorization(`${o.redirectUri}?code=x&state=bad`, req, o), { reason: 'state_mismatch' });
  await assert.rejects(completeAuthorization(`${o.redirectUri}?error=access_denied&state=${req.state}`, req, o), { reason: 'access_denied' });
  assert.equal(grants.length, 0);
  await completeAuthorization(`${o.redirectUri}?code=x&state=${req.state}`, req, o);
  assert.equal(grants[0].code_verifier, req.codeVerifier);
});

test('watchPlayback reports changes only', async () => {
  const mock = createMockSpotify();
  let state = { is_playing: true, progress_ms: 1000, item: { id: 'a' } };
  mock.on('player.state', () => state);
  const seen = [];
  const w = watchPlayback(mock.client, { intervalMs: 60000, onChange: (s) => seen.push(s?.item.id ?? null) });
  await w.refresh();
  await w.refresh();
  state = { ...state, progress_ms: 90000 };
  await w.refresh();
  state = null;
  await w.refresh();
  w.stop();
  assert.deepEqual(seen, ['a', 'a', null]);
});

test('errors are recognized across ESM and CommonJS builds', () => {
  const cjs = createRequire(import.meta.url)('spotify-node-wrapper');
  assert.ok(new cjs.SpotifyError('x', { code: 'timeout' }) instanceof SpotifyError);
  assert.ok(!(new Error('x') instanceof SpotifyError));
});
