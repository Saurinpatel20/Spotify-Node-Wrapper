import { SpotifyClient, type Track, type Artist, type Page, type PlaylistsGetOptions } from 'spotify-node-wrapper';
import { createQueries } from 'spotify-node-wrapper/query';
import { createOAuth } from 'spotify-node-wrapper/oauth';
import { redisStore, ioredisStore, upstashStore, kvStore } from 'spotify-node-wrapper/stores';
import { createMockSpotify, fixture } from 'spotify-node-wrapper/testing';
import { otelMiddleware } from 'spotify-node-wrapper/otel';
import { getAlbum } from 'spotify-node-wrapper/legacy';
import { QueryClient, InfiniteQueryObserver } from '@tanstack/query-core';
import { createClient } from 'redis';
import { Redis as IoRedis } from 'ioredis';
import { Redis as Upstash } from '@upstash/redis';
import { trace, metrics } from '@opentelemetry/api';
import { Hono } from 'hono';
import express from 'express';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
const expect = <_ extends true>() => {};

export async function types(opts: PlaylistsGetOptions) {
  const s = new SpotifyClient({ middleware: [otelMiddleware({ tracer: trace.getTracer('t'), meter: metrics.getMeter('m') })] });
  const t = await s.tracks.get('x');
  expect<Equal<typeof t, Track>>();
  const r = await s.search('q', ['track', 'artist']);
  expect<Equal<keyof typeof r, 'tracks' | 'artists' | 'best_match'>>();
  const all = await s.searchAll('q', 'artist').all();
  expect<Equal<typeof all, Artist[]>>();
  for await (const item of s.library.tracks()) item.track.name.toUpperCase();
  const partial = await s.playlists.get('x', { fields: 'name' });
  expect<Equal<typeof partial.name, string | undefined>>();
  const full = await s.playlists.get('x', { market: 'US' });
  expect<Equal<typeof full.name, string>>();
  await s.playlists.get('x', opts);
  // @ts-expect-error unknown option
  await s.tracks.get('x', { nope: 1 });

  const q = createQueries(s);
  const qc = new QueryClient();
  const fetched = await qc.fetchQuery(q.query('tracks.get', 'x', { market: 'US' }));
  expect<Equal<typeof fetched, Track>>();
  const found = await qc.fetchQuery(q.query('search', 'q', 'track'));
  expect<Equal<typeof found.tracks, Page<Track> | undefined>>();
  await qc.fetchQuery(q.query('me.profile'));
  const inf = await qc.fetchInfiniteQuery(q.infinite('library.tracks', { limit: 10 }));
  inf.pages[0]!.items[0]!.track.name;
  new InfiniteQueryObserver(qc, q.infinite('me.followedArtists'));
  // @ts-expect-error not paginated
  q.infinite('tracks.get', 'x');
  await q.mutation('playlists.addItems').mutationFn(['p', ['a']]);

  const auth = createOAuth();
  new Hono().all('/auth/*', (c) => auth.handle(c.req.raw));
  express().use('/auth', auth.express);
  await auth.session(express.request);

  redisStore(createClient());
  ioredisStore(new IoRedis());
  upstashStore(new Upstash({ url: 'https://x', token: 't' }));
  kvStore({ get: async () => null, put: async () => {}, delete: async () => {} });

  const mock = createMockSpotify({ handlers: { 'tracks.get': { name: 'a' }, 'library.tracks': [{ track: { name: 'b' } }], 'player.state': null } });
  mock.on('player.devices', []);
  fixture('Track', { name: 'x' }).name;
  await getAlbum('t', 'x');
}
