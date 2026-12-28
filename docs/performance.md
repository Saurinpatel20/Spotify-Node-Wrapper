# Performance

## What happens automatically

- **Batching.** `getMany` removes duplicates and sends full batches in parallel.
- **Automatic batching.** Single lookups started in the same tick, for example inside `Promise.all(ids.map(...))`, become one batch request. This applies to albums, artists, tracks, episodes, audiobooks and chapters. Shows are excluded because the batch endpoint omits their episodes. Calls with their own `signal`, `timeoutMs` or `cache` are sent alone.
- **Deduplication.** Identical GET requests in flight with the same `timeoutMs` share one response. Each caller gets its own object, and one caller aborting does not cancel the others.
- **Parallel pagination.** `.all()` reads the total from the first page and fetches the rest concurrently.
- **Concurrency limit.** At most `concurrency` requests run at once, which avoids bursts that trigger rate limits.

## Caching

Caching is off by default.

```ts
const spotify = new SpotifyClient({ cache: true }); // 5 minutes, 500 entries
const custom = new SpotifyClient({ cache: { ttlMs: 60_000, maxEntries: 2000 } });
```

Player state is not cached unless a call asks for it. Any write clears cached user data and keeps catalog data. `await spotify.clearCache()` clears everything.

To share a cache across processes, pass a [store](./integrations.md#stores) and a `namespace` that is unique per user:

```ts
new SpotifyClient({ cache: { store: redisStore(redis), namespace: user.account_id } });
```

Keep cached data temporary. Spotify's terms do not allow permanent copies of its content.

## Call options

Every method accepts these alongside its own options:

| Option | Description |
| --- | --- |
| `signal` | An `AbortSignal` |
| `timeoutMs` | Overrides the client timeout |
| `cache` | `false` bypasses the cache, `'reload'` refreshes it, a number sets the TTL in ms |

## Benchmarks

Measured against 3.2.1 with a local server adding 20 ms to each request. Run `npm run bench` to compare with the bundled legacy client.

| Workload | 3.2.1 | 4.0 | Speedup |
| --- | --- | --- | --- |
| Fetch 100 tracks in one call | 461 ms (100 req) | 23 ms (1 req) | 19.8x |
| 100 concurrent single-track lookups | 38 ms (100 req) | 24 ms (1 req) | 1.6x |
| Collect 1,000 saved tracks | 462 ms (20 req) | 123 ms (20 req) | 3.8x |
| Repeat a cached lookup | 23 ms (1 req) | 0.013 ms (0 req) | >1000x |

## Tips

- Reuse one client per user so tokens, connections and caches are shared.
- Call `await spotify.getAccessToken()` at startup to fetch the token early.
- Use `fields` on playlist calls to shrink responses.
