# spotify-node-wrapper

A fast, fully typed client for the [Spotify Web API](https://developer.spotify.com/documentation/web-api) with zero dependencies.

- **Complete.** Every current operation in Spotify's Personal and Business tiers, including the December 2026 changes.
- **Typed.** Request and response types are generated from Spotify's OpenAPI specs.
- **Fast.** Batch lookups, automatic request batching, parallel pagination, request deduplication and an optional cache.
- **Resilient.** Shared rate-limit backoff, safe retries, timeouts and immediate failure when your quota runs out.
- **Portable.** Node 22+, Bun, Deno, browsers and edge runtimes. ESM and CommonJS. About 12 KB min+gzip.

## Install

```bash
npm install spotify-node-wrapper
```

Upgrading from 2.x or 3.x? The old API is still available at `spotify-node-wrapper/legacy`. See the [migration guide](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/migration.md).

## Quick start

Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).

```ts
import { SpotifyClient } from 'spotify-node-wrapper';

const spotify = new SpotifyClient({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
});

const album = await spotify.albums.get('https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy');
const { tracks } = await spotify.search('daft punk', 'track', { limit: 5 });
```

`clientId` and `clientSecret` default to `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`. Tokens are fetched and refreshed for you.

To act for a user from a script:

```ts
import { SpotifyClient } from 'spotify-node-wrapper';
import { fileTokenStore, loginWithBrowser } from 'spotify-node-wrapper/node';

const tokenStore = fileTokenStore('./.spotify-token.json');
if (!(await tokenStore.get())) {
  await tokenStore.set(await loginWithBrowser({ scopes: ['user-library-read', 'user-modify-playback-state'] }));
}

const spotify = new SpotifyClient({ tokenStore });
const liked = await spotify.library.tracks().all({ maxItems: 500 });
await spotify.player.play({ uris: liked.slice(0, 20).map((s) => s.track.uri) });
```

Register `http://127.0.0.1:8888/callback` as a redirect URI first, and keep the token file out of git.

## Highlights

```ts
// IDs, URIs and links all work.
await spotify.tracks.get('spotify:track:11dFghVXANMlKmJXsNCbNl');

// Any number of IDs. Lists are split into the largest batches Spotify allows.
const tracks = await spotify.tracks.getMany(ids);

// Separate lookups made in the same tick are combined into one request.
const [a, b] = await Promise.all([spotify.artists.get(idA), spotify.artists.get(idB)]);

// Await one page, stream items, or collect them in parallel.
const page = await spotify.me.topArtists({ time_range: 'short_term' });
for await (const item of spotify.playlists.items(playlistId)) console.log(item.item?.name);
const everything = await spotify.me.playlists().all();

// One error type with a stable code.
try {
  await spotify.player.pause();
} catch (e) {
  if (e instanceof SpotifyError && e.code === 'quota_exceeded') console.log(`Try again in ${e.retryAfter}s`);
  else throw e;
}
```

## Integrations

Each integration is a separate entry point and adds no dependencies.

| Entry point | What it gives you |
| --- | --- |
| `spotify-node-wrapper/oauth` | Sign-in handlers and encrypted sessions for Next.js, Hono, Express and any fetch-based server |
| `spotify-node-wrapper/query` | TanStack Query options and a now-playing watcher |
| `spotify-node-wrapper/stores` | Token and cache storage for memory, Web Storage, Redis, Upstash and Cloudflare KV |
| `spotify-node-wrapper/node` | File storage and browser sign-in for scripts |
| `spotify-node-wrapper/testing` | A mock Spotify client with realistic fixtures |
| `spotify-node-wrapper/tools` | Validated tools for agents and automation |
| `spotify-node-wrapper/mcp` | An MCP server over stdio or HTTP |
| `spotify-node-wrapper/otel` | OpenTelemetry traces and metrics |
| `spotify-node-wrapper/legacy` | The 3.x API |

There is also a command-line tool:

```bash
npx spotify-node-wrapper login
npx spotify-node-wrapper me.topTracks --time_range short_term --limit 5
```

## Documentation

- [Usage](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/usage.md): client options, pagination, errors
- [Authentication](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/auth.md)
- [Tiers, quotas and rate limits](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/limits.md)
- [Performance](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/performance.md)
- [Integrations](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/integrations.md)
- [CLI, tools and MCP](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/cli-and-mcp.md)
- [API reference](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/api.md)
- [Migrating from 2.x and 3.x](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/migration.md)
- [Changelog](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/CHANGELOG.md)

## Development

```bash
npm install
npm run build
npm run check   # generated files are current and types compile
npm test        # offline
npm run bench
```

To pick up Spotify API changes, refresh `spec/*.yaml` from `https://developer.spotify.com/reference/web-api/open-api-schema-{personal,business}.yaml`, map any new operations in `scripts/operations.mjs`, and run `npm run generate`.

## License

ISC. This project is not affiliated with Spotify. Apps built with it must follow [Spotify's Developer Terms](https://developer.spotify.com/terms).
