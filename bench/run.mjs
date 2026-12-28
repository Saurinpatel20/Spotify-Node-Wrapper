import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SpotifyClient } from '../dist/index.js';

const baseline = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2], 'index.js')).href : '../dist/legacy/index.js');
let latency = 20;
let count = 0;
const track = (id) => ({ id, name: `Track ${id}`, uri: `spotify:track:${id}`, artists: [{ id: 'a', name: 'Artist' }], duration_ms: 200000 });

const server = createServer((req, res) => {
  count++;
  const u = new URL(req.url, 'http://x');
  const path = u.pathname.replace(/^\/v1/, '');
  let body;
  if (path === '/tracks') body = { tracks: u.searchParams.get('ids').split(',').map(track) };
  else if (path.startsWith('/tracks/')) body = track(path.slice(8));
  else {
    const limit = Number(u.searchParams.get('limit') ?? 20), offset = Number(u.searchParams.get('offset') ?? 0), total = 1000;
    body = { limit, offset, total, next: offset + limit < total ? `https://api.spotify.com/v1${path}?offset=${offset + limit}&limit=${limit}` : null, items: Array.from({ length: Math.min(limit, total - offset) }, (_, i) => track(`t${offset + i}`)) };
  }
  const send = () => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  latency ? setTimeout(send, latency) : send();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => realFetch(String(url).replace('https://api.spotify.com', origin), init);

const ids = Array.from({ length: 100 }, (_, i) => `id${i}`);
const old = new baseline.SpotifyClient({ accessToken: 't' });
const now = new SpotifyClient({ auth: 't' });
const cached = new SpotifyClient({ auth: 't', cache: true });
await cached.tracks.get('hot');

async function measure(fn, runs = 5) {
  const times = [];
  let requests = 0;
  for (let i = 0; i < runs; i++) {
    count = 0;
    const t = performance.now();
    await fn();
    times.push(performance.now() - t);
    requests = count;
  }
  return { ms: times.sort((a, b) => a - b)[runs >> 1], requests };
}

const cases = [
  ['Fetch 100 tracks in one call', () => old.getSeveralTracks(ids), () => now.tracks.getMany(ids)],
  ['100 concurrent single-track lookups', () => Promise.all(ids.map((id) => old.getTrack(id))), () => Promise.all(ids.map((id) => now.tracks.get(id)))],
  ['Collect 1,000 saved tracks', () => old.getAll('me/tracks'), () => now.library.tracks().all()],
  ['Repeat a cached lookup', () => old.getTrack('hot'), () => cached.tracks.get('hot')],
];
await now.tracks.get('warm');
await old.getTrack('warm');
const fmt = (r) => `${r.ms < 1 ? r.ms.toFixed(3) : r.ms.toFixed(0)} ms (${r.requests} req)`;
console.log(`Simulated latency: ${latency} ms per request\n\n| Workload | Before | After | Speedup |\n| --- | --- | --- | --- |`);
for (const [name, a, b] of cases) {
  const x = await measure(a), y = await measure(b);
  console.log(`| ${name} | ${fmt(x)} | ${fmt(y)} | ${(x.ms / y.ms).toFixed(1)}x |`);
}

const canned = JSON.stringify(track('x'));
globalThis.fetch = async () => new Response(canned, { status: 200 });
const ops = async (fn, n = 20000) => {
  for (let i = 0; i < 2000; i++) await fn();
  const t = performance.now();
  for (let i = 0; i < n; i++) await fn();
  return ((performance.now() - t) * 1000) / n;
};
const best = async (fn) => Math.min(await ops(fn), await ops(fn), await ops(fn));
const raw = await best(async () => (await fetch('https://api.spotify.com/v1/tracks/x')).json());
const before = await best(() => old.getTrack('x'));
const after = await best(() => now.tracks.get('x'));
console.log(`\nClient overhead per call above raw fetch: before ${(before - raw).toFixed(1)} µs, after ${(after - raw).toFixed(1)} µs`);
server.close();
server.closeAllConnections();
