# Usage

## Calling methods

Methods live on namespaces: `albums`, `artists`, `tracks`, `shows`, `episodes`, `audiobooks`, `chapters`, `library`, `me`, `playlists`, `player`, `browse` and `users`, plus `search` and `searchAll` on the client itself. The [API reference](./api.md) lists them all.

Required parameters are positional. Everything else goes in a trailing options object, using Spotify's own parameter names:

```ts
await spotify.artists.albums(artistId, { include_groups: ['album', 'single'], limit: 10 });
await spotify.playlists.create('Road trip', { public: false });
```

Reads return Spotify's data. Methods that wrap a single list return the list directly, so `player.devices()` resolves to `Device[]`. Commands with no response body resolve to `undefined`, and `player.state()` resolves to `null` when nothing is active.

## Client options

| Option | Default | Description |
| --- | --- | --- |
| `clientId`, `clientSecret`, `refreshToken`, `token`, `tokenStore`, `onToken`, `auth` | | See [Authentication](./auth.md). |
| `tier` | `'personal'` | `'personal'` or `'business'`. See [Limits](./limits.md). |
| `market` | | ISO country code applied wherever `market` is accepted. |
| `timeoutMs` | `15000` | Per attempt. `0` disables it. |
| `concurrency` | `6` | Maximum simultaneous requests. |
| `retry` | `{ maxRetries: 3, baseDelayMs: 400, maxDelayMs: 30000 }` | `false` disables retries. |
| `cache` | off | See [Caching](./performance.md#caching). |
| `dedupe` | `true` | Share identical GET requests that are in flight. |
| `autoBatch` | `true` | Combine single lookups made in the same tick. |
| `fetch` | global `fetch` | Custom `(url, init) => Promise<Response>`. |
| `baseUrl`, `tokenUrl` | Spotify | Point the client at a proxy. |
| `headers` | | Extra headers on every API request. |
| `middleware` | | Observe requests. See [Middleware](#middleware). |

Settings belong to one client instance.

## IDs, URIs and links

Any `id` accepts `4aawyAB9vmqN3uQ7FjRGTy`, `spotify:album:4aawyAB9vmqN3uQ7FjRGTy` or `https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy`. Passing the wrong type throws before a request is sent.

Playlist and player methods treat bare IDs as tracks. `library.*` methods and `context_uri` need a URI or link because they accept several types.

```ts
import { parseSpotifyRef, toId, toUri, toUrl } from 'spotify-node-wrapper';

parseSpotifyRef(link);          // { type: 'album', id: '...' } or null
toUri(id, 'album');             // 'spotify:album:...'
await spotify.library.save([toUri(id, 'album')]);
```

## Lists

`getMany`, `library.save`, `library.remove`, `library.contains` and the playlist item methods accept lists of any length and split them for you. `getMany` keeps your order and returns `null` for unavailable items. `playlists.replaceItems` with more than 100 items replaces the first 100 and appends the rest.

## Pagination

Paginated methods return a lazy `PagedRequest`. Nothing is sent until you use it.

```ts
const page = await spotify.library.albums({ limit: 10 });     // one page

for await (const saved of spotify.library.albums()) {          // item by item
  if (saved.album.name === 'Discovery') break;
}

for await (const page of spotify.library.albums().pages()) {}  // page by page

const all = await spotify.library.albums().all({ maxItems: 1000, concurrency: 4 });
```

When you iterate or collect without a `limit`, the client uses the largest page the endpoint allows. `.all()` fetches remaining pages in parallel for offset-based endpoints. `me.followedArtists` and `player.recentlyPlayed` use cursors and are fetched in order.

If you pass `fields` to `playlists.items`, include `next`, `total`, `limit` and `offset` so pagination can continue. Responses filtered with `fields` are typed as partial.

## Search

The result type follows the types you ask for.

```ts
const { artists, albums, best_match } = await spotify.search('bjork', ['artist', 'album'], { best_match: true });
const more = await spotify.searchAll('bjork', 'track').all({ maxItems: 50 });
```

Null entries that Spotify sometimes returns in search results are removed.

## Errors

Failures throw a `SpotifyError` with `code`, `status`, `reason`, `retryAfter` (seconds), `method`, `url` and `body`.

| `code` | Meaning |
| --- | --- |
| `bad_request`, `unauthorized`, `forbidden`, `not_found` | HTTP 400, 401, 403, 404 |
| `rate_limited` | Too many requests in a short time |
| `quota_exceeded` | Your Personal-tier quota is used up |
| `server_error`, `api_error` | 5xx or another unexpected status |
| `auth_error` | Sign-in or token request failed |
| `reauth_required` | The user has to sign in again |
| `network_error`, `timeout` | No response arrived |
| `invalid_argument` | The call was rejected before sending |

Aborting with your own `signal` rejects with that signal's reason.

## Watching playback

```ts
import { watchPlayback } from 'spotify-node-wrapper';

const watcher = watchPlayback(spotify, {
  intervalMs: 5000,
  idleIntervalMs: 15000,
  onChange: (state, previous) => console.log(state?.item?.name ?? 'Nothing playing'),
  onError: console.error,
});
await spotify.player.next();
await watcher.refresh();
watcher.stop();
```

`onChange` fires when the track, play state, device, volume, shuffle, repeat or context changes, or when the user seeks. The watcher polls right after a track is due to end and backs off on errors.

## Middleware

```ts
const spotify = new SpotifyClient({
  middleware: [async (req, next) => {
    const res = await next();
    console.log(req.operation, res.status, `${res.durationMs.toFixed(0)}ms`);
    return res;
  }],
});
```

Middleware runs once per network attempt.

## Lower-level calls

```ts
await spotify.call('tracks.get', { id, market: 'US' });
await spotify.request('/me/top/artists', { query: { limit: 5 } });
```

`request` only accepts paths under the API base URL, so your token is never sent elsewhere.
