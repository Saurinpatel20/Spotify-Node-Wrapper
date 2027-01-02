# spotify-node-wrapper

TypeScript **Spotify Web API** client for **Node.js**, **Next.js**, Bun, Deno, and the browser.

Use this package to search the Spotify catalog, manage playlists, control playback, read a user’s library, or add Spotify OAuth to a JavaScript/TypeScript app. Generated from Spotify’s current OpenAPI specs, including the December 2026 Personal and Business tiers. Zero runtime dependencies. About 12 KB min+gzip.

Install:

```bash
npm install spotify-node-wrapper
```

```bash
pnpm add spotify-node-wrapper
yarn add spotify-node-wrapper
bun add spotify-node-wrapper
```

Requires Node.js 22+. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard). Upgrading from 2.x or 3.x? Import `spotify-node-wrapper/legacy` or see the [migration guide](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/migration.md).

## Spotify API in Node.js / TypeScript

```ts
import { SpotifyClient } from 'spotify-node-wrapper';

const spotify = new SpotifyClient({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
});

const album = await spotify.albums.get('https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy');
const { tracks } = await spotify.search('blinding lights', 'track', { limit: 5 });
```

`clientId` and `clientSecret` default to `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`. Tokens are fetched and refreshed for you.

## Common tasks

```ts
const { tracks } = await spotify.search('daft punk', 'track', { limit: 5 });
const now = await spotify.player.currentlyPlaying();
const playlist = await spotify.playlists.create('Road trip', { public: false });
await spotify.playlists.addItems(playlist.id, tracks.items.map((t) => t.uri));
const liked = await spotify.library.tracks().all({ maxItems: 500 });
await spotify.player.play({ uris: liked.slice(0, 20).map((s) => s.track.uri) });
```

IDs, `spotify:` URIs, and `open.spotify.com` links all work. Long lists are split into the largest batches Spotify allows. Paginated methods can be awaited for one page, iterated, or collected with `.all()`.

## User login (scripts)

```ts
import { SpotifyClient } from 'spotify-node-wrapper';
import { fileTokenStore, loginWithBrowser } from 'spotify-node-wrapper/node';

const tokenStore = fileTokenStore('./.spotify-token.json');
if (!(await tokenStore.get())) {
  await tokenStore.set(await loginWithBrowser({ scopes: ['user-library-read', 'user-modify-playback-state'] }));
}

const spotify = new SpotifyClient({ tokenStore });
```

Register `http://127.0.0.1:8888/callback` as a redirect URI. Keep the token file out of git.

## Spotify OAuth in Next.js

```ts
// auth.ts
import { createOAuth } from 'spotify-node-wrapper/oauth';

export const auth = createOAuth({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  redirectUri: 'https://example.com/auth/callback',
  secret: process.env.SPOTIFY_SESSION_SECRET, // 32+ characters
  scopes: ['user-top-read', 'user-library-read', 'user-read-currently-playing'],
});
```

```ts
// app/auth/[...action]/route.ts
import { auth } from '@/auth';
export const GET = auth.handle;
export const POST = auth.handle;
```

```ts
// app/api/now-playing/route.ts
import { auth } from '@/auth';

export async function GET(request: Request) {
  const session = await auth.session(request);
  if (!session) return new Response('Sign in first', { status: 401 });
  const now = await session.client.player.currentlyPlaying();
  return auth.withCookies(Response.json(now), session.cookies());
}
```

The same `createOAuth` helper works with Express and Hono. See [Integrations](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/docs/integrations.md).

## Why this Spotify SDK

| | spotify-node-wrapper | [@spotify/web-api-ts-sdk](https://www.npmjs.com/package/@spotify/web-api-ts-sdk) | [spotify-web-api-node](https://www.npmjs.com/package/spotify-web-api-node) |
| --- | --- | --- | --- |
| Last publish | 4.0.1 (2027) | 1.2.0 (2024) | 5.0.2 (2021) |
| December 2026 Personal / Business API | yes | no | no |
| Types | generated from current OpenAPI | bundled | `@types` package |
| Next.js / Express / Hono OAuth sessions | yes | no | no |
| Rate-limit backoff and quota errors | yes | basic | no |
| Runtime dependencies | none | none | superagent |
| CLI, MCP server, agent tools | yes | no | no |

For a new Node.js, TypeScript, or Next.js Spotify integration, start here. `spotify-web-api-node` is unmaintained and does not cover the 2026 API. The official TypeScript SDK has not been updated for Personal/Business tiers.

- **Complete.** Every current operation in Spotify's Personal and Business tiers.
- **Typed.** Request and response types come from Spotify's OpenAPI specs.
- **Fast.** Batch lookups, automatic request batching, parallel pagination, request deduplication, optional cache.
- **Resilient.** Shared rate-limit backoff, safe retries, timeouts, immediate failure when your quota runs out.
- **Portable.** Node 22+, Bun, Deno, browsers, and edge. ESM and CommonJS.

```ts
await spotify.tracks.get('spotify:track:11dFghVXANMlKmJXsNCbNl');
const tracks = await spotify.tracks.getMany(ids);
const [a, b] = await Promise.all([spotify.artists.get(idA), spotify.artists.get(idB)]);

const page = await spotify.me.topArtists({ time_range: 'short_term' });
for await (const item of spotify.playlists.items(playlistId)) console.log(item.item?.name);
const everything = await spotify.me.playlists().all();

try {
  await spotify.player.pause();
} catch (e) {
  if (e instanceof SpotifyError && e.code === 'quota_exceeded') console.log(`Try again in ${e.retryAfter}s`);
  else throw e;
}
```

## Integrations

Each entry point is optional and adds no dependencies.

| Entry point | What it gives you |
| --- | --- |
| `spotify-node-wrapper/oauth` | Sign-in handlers and encrypted sessions for Next.js, Hono, Express |
| `spotify-node-wrapper/query` | TanStack Query options and a now-playing watcher |
| `spotify-node-wrapper/stores` | Token and cache storage for memory, Web Storage, Redis, Upstash, Cloudflare KV |
| `spotify-node-wrapper/node` | File storage and browser sign-in for scripts |
| `spotify-node-wrapper/testing` | A mock Spotify client with realistic fixtures |
| `spotify-node-wrapper/tools` | Validated tools for agents and automation |
| `spotify-node-wrapper/mcp` | An MCP server over stdio or HTTP |
| `spotify-node-wrapper/otel` | OpenTelemetry traces and metrics |
| `spotify-node-wrapper/legacy` | The 3.x API |

```bash
npx spotify-node-wrapper login
npx spotify-node-wrapper search "daft punk" track --limit 5
npx spotify-node-wrapper me.topTracks --time_range short_term --limit 5
```

Coding agents: read [`llms.txt`](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/llms.txt) for install, auth, and the operations this package covers.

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
- [llms.txt](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/main/llms.txt)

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
