import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { QueryClient } from '@tanstack/query-core';
import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import express from 'express';
import { Hono } from 'hono';
import { createOAuth } from 'spotify-node-wrapper/oauth';
import { createQueries } from 'spotify-node-wrapper/query';
import { createMockSpotify } from 'spotify-node-wrapper/testing';
import { createTools } from 'spotify-node-wrapper/tools';
import { createMcpServer } from 'spotify-node-wrapper/mcp';
import { otelMiddleware } from 'spotify-node-wrapper/otel';
import { memoryStore, webStorageStore, upstashStore, kvStore } from 'spotify-node-wrapper/stores';
import { fileStore, fileTokenStore, loginWithBrowser } from 'spotify-node-wrapper/node';

const jar = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
const base = { clientId: 'c', clientSecret: 's', redirectUri: 'https://app.example/auth/callback', secret: 'x'.repeat(32) };

async function signIn(auth, returnTo = '/home') {
  const login = await auth.handle(new Request(`https://app.example/auth/login?returnTo=${encodeURIComponent(returnTo)}`));
  const state = new URL(login.headers.get('location')).searchParams.get('state');
  return auth.handle(new Request(`${base.redirectUri}?code=abc&state=${state}`, { headers: { cookie: jar(login) } }));
}

for (const mode of ['cookie', 'store']) {
  test(`OAuth ${mode} session lifecycle`, async () => {
    const mock = createMockSpotify();
    let short = true;
    const fetch = async (url, init) => {
      const res = await mock.fetch(url, init);
      if (!url.endsWith('/api/token') || !short) return res;
      short = false;
      return Response.json({ ...(await res.json()), expires_in: 10 });
    };
    const auth = createOAuth({ ...base, fetch, store: mode === 'store' ? memoryStore() : undefined });
    const cb = await signIn(auth);
    assert.equal(cb.headers.get('location'), '/home');
    const cookie = jar(cb);
    assert.ok(!cookie.includes('mock-token'));
    const session = await auth.session(new Headers({ cookie }));
    assert.equal((await session.client.me.profile()).type, 'user');
    assert.equal(session.cookies().length, mode === 'cookie' ? 1 : 0);
    assert.equal(await auth.session(new Headers({ cookie: `${cookie.slice(0, -4)}AAAA` })), null);
    assert.equal((await auth.logout(new Request('https://app.example/auth/logout', { method: 'POST', headers: { cookie, origin: 'https://evil.example' } }))).status, 403);
    await auth.logout(new Request('https://app.example/auth/logout', { method: 'POST', headers: { cookie } }));
    if (mode === 'store') assert.equal(await auth.session(new Headers({ cookie })), null);
  });
}

test('OAuth rejects open redirects and forged callbacks', async () => {
  const auth = createOAuth({ ...base, fetch: createMockSpotify().fetch });
  for (const to of ['//[', '//evil.example', '/\\evil.example', '/..//evil.example', 'https://evil.example']) {
    assert.equal((await signIn(auth, to)).headers.get('location'), '/', to);
  }
  assert.equal((await auth.callback(new Request(`${base.redirectUri}?code=a&state=b`))).status, 400);
});

test('OAuth mounts on Hono and Express', async () => {
  const auth = createOAuth(base);
  const app = new Hono().all('/auth/*', (c) => auth.handle(c.req.raw));
  assert.equal((await app.request('/auth/login')).status, 302);
  const ex = express().use('/auth', auth.express).get('/auth/other', (_, res) => res.send('other'));
  const server = ex.listen(0);
  await new Promise((r) => server.once('listening', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${origin}/auth/login`, { redirect: 'manual' });
    assert.equal(res.status, 302);
    assert.match(res.headers.get('set-cookie'), /HttpOnly/);
    assert.equal(await (await fetch(`${origin}/auth/other`)).text(), 'other');
  } finally { server.close(); }
});

test('TanStack infinite queries walk offset and cursor pages', async () => {
  const mock = createMockSpotify({ handlers: { 'library.tracks': [{}, {}, {}], 'me.followedArtists': [{}, {}, {}] } });
  const q = createQueries(mock.client);
  const qc = new QueryClient();
  for (const name of ['library.tracks', 'me.followedArtists']) {
    const data = await qc.fetchInfiniteQuery({ ...q.infinite(name, { limit: 2 }), pages: 3 });
    assert.equal(data.pages.flatMap((p) => p.items).length, 3);
  }
  qc.clear();
});

test('mock client validates input and injects failures', async () => {
  const mock = createMockSpotify({ handlers: { 'tracks.getMany': [{ id: 'b', name: 'B' }] } });
  const [a, b] = await mock.client.tracks.getMany(['a', 'b']);
  assert.deepEqual([a.id, b.name, b.uri], ['a', 'B', 'spotify:track:b']);
  await assert.rejects(mock.client.search('q', 'track', { limit: 50 }), { code: 'bad_request' });
  await assert.rejects(mock.client.browse.markets(), { code: 'forbidden' });
  mock.failNext(503, { times: 2 });
  await mock.client.me.profile();
  assert.equal(mock.calls('me.profile').length, 3);
});

test('agent tools are read-only by default and validate input', async () => {
  const { client } = createMockSpotify();
  const tools = createTools(client);
  assert.ok(tools.every((t) => t.readOnly));
  assert.ok(!tools.some((t) => t.operation === 'browse.markets'));
  const search = tools.find((t) => t.name === 'spotify_search');
  assert.ok((await search.execute({ q: 'x', type: ['track'] })).tracks);
  await assert.rejects(search.execute({ q: 'x', type: ['nope'] }), { code: 'invalid_argument' });
  await assert.rejects(search.execute({ q: 'x', type: ['track'], timeoutMs: 1 }), { code: 'invalid_argument' });
  const writes = createTools(client, { allowWrites: true, include: ['player.*'], exclude: ['player.volume'] });
  assert.ok(writes.some((t) => t.operation === 'player.pause') && !writes.some((t) => t.operation === 'player.volume'));
});

test('MCP server serves tool calls over HTTP', async () => {
  const mock = createMockSpotify({ handlers: { 'library.tracks': [{}, {}] } });
  const server = createMcpServer(mock.client, { compact: true });
  const rpc = async (method, params) => (await server.fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }))).json();
  const ok = await rpc('tools/call', { name: 'spotify_call', arguments: { operation: 'library.tracks', params: { max_items: 5 } } });
  assert.equal(JSON.parse(ok.result.content[0].text).length, 2);
  const denied = await rpc('tools/call', { name: 'spotify_call', arguments: { operation: 'player.pause' } });
  assert.equal(denied.result.isError, true);
  assert.equal((await rpc('server/discover')).error.code, -32601);
  assert.equal((await server.fetch(new Request('http://x', { method: 'POST', body: '{}' }))).status, 415);
});

test('the official MCP client connects to the stdio server', async () => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['dist/spotify-node-wrapper.js', 'mcp', '--include', 'search'], env: { ...process.env, SPOTIFY_ACCESS_TOKEN: 't' } }));
  try {
    assert.deepEqual((await client.listTools()).tools.map((t) => t.name), ['spotify_search']);
    assert.equal((await client.callTool({ name: 'spotify_search', arguments: {} })).isError, true);
  } finally { await client.close(); }
});

test('CLI parses arguments and reports errors', async () => {
  const run = promisify(execFile);
  const env = { ...process.env, SPOTIFY_ACCESS_TOKEN: 't' };
  const { stdout } = await run(process.execPath, ['dist/spotify-node-wrapper.js', 'list', 'player']);
  assert.match(stdout, /player\.pause/);
  await assert.rejects(run(process.execPath, ['dist/spotify-node-wrapper.js', 'player.volume', '500'], { env }), (e) => /at most 100/.test(e.stderr));
  await assert.rejects(run(process.execPath, ['dist/spotify-node-wrapper.js', 'me.profile', '--bogus', '1'], { env }), (e) => /Unknown option/.test(e.stderr));
});

test('OpenTelemetry spans omit query strings and mark failures', async () => {
  const exporter = new InMemorySpanExporter();
  const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
  const mock = createMockSpotify({ client: { middleware: [otelMiddleware({ tracer: provider.getTracer('t') })] } });
  await mock.client.search('secret-term', 'track');
  mock.failNext(404);
  await assert.rejects(mock.client.tracks.get('a'));
  const [ok, failed] = exporter.getFinishedSpans();
  assert.equal(ok.name, 'spotify search');
  assert.ok(!JSON.stringify(ok.attributes).includes('secret-term'));
  assert.equal(failed.attributes['url.template'], '/tracks/{id}');
  assert.equal(failed.status.code, 2);
});

test('store adapters round-trip values', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'spw-'));
  const m = new Map();
  const stores = [
    fileStore(dir),
    webStorageStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }),
    upstashStore({ get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null), set: async (k, v) => m.set(k, v), del: async (k) => m.delete(k) }),
    kvStore({ get: async (k) => m.get(k) ?? null, put: async (k, v, o) => { assert.ok(!o || o.expirationTtl >= 60); m.set(k, v); }, delete: async (k) => m.delete(k) }),
  ];
  for (const s of stores) {
    await s.set('k', '123', 1000);
    assert.equal(await s.get('k'), '123');
    await s.delete('k');
    assert.equal(await s.get('k'), null);
  }
  const file = join(dir, 'sub', 'token.json');
  await fileTokenStore(file).set({ access_token: 'a', expires_at: 1 });
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);
  await rm(dir, { recursive: true });
});

test('local login ignores stray callbacks', async () => {
  const token = await loginWithBrowser({
    clientId: 'c', redirectUri: 'http://127.0.0.1:0/callback', fetch: createMockSpotify().fetch,
    onUrl: async (url) => {
      const q = new URL(url).searchParams;
      const cb = q.get('redirect_uri');
      assert.equal((await fetch(`${cb}?error=access_denied&state=wrong`)).status, 400);
      await fetch(`${cb}?code=abc&state=${q.get('state')}`);
    },
  });
  assert.equal(token.refresh_token, 'mock-refresh');
});
