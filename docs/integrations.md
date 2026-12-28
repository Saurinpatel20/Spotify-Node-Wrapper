# Integrations

## OAuth

`createOAuth` handles sign-in with PKCE and state checks, stores the session, and gives you a client for the signed-in user.

```ts
// auth.ts
import { createOAuth } from 'spotify-node-wrapper/oauth';

export const auth = createOAuth({
  clientId: process.env.SPOTIFY_CLIENT_ID,
  clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  redirectUri: 'https://example.com/auth/callback',
  secret: process.env.SPOTIFY_SESSION_SECRET, // 32+ random characters
  scopes: ['user-top-read', 'user-library-read'],
});
```

`auth.handle` serves three routes: `…/login`, your redirect URI, and `POST …/logout`. Add `?returnTo=/path` to the login link to choose where the user lands.

### Next.js

```ts
// app/auth/[...action]/route.ts
import { auth } from '@/auth';
export const GET = auth.handle;
export const POST = auth.handle;
```

```ts
// app/api/top/route.ts
export async function GET(request: Request) {
  const session = await auth.session(request);
  if (!session) return new Response('Sign in first', { status: 401 });
  const top = await session.client.me.topTracks({ limit: 10 });
  return auth.withCookies(Response.json(top), session.cookies());
}
```

In Server Components, call `auth.session(await headers())` and use a server-side `store`, because Server Components cannot set cookies.

### Hono

```ts
app.all('/auth/*', (c) => auth.handle(c.req.raw));
app.get('/me', async (c) => {
  const session = await auth.session(c.req.raw);
  if (!session) return c.redirect('/auth/login');
  return auth.withCookies(Response.json(await session.client.me.profile()), session.cookies());
});
```

### Express

```ts
app.use('/auth', auth.express);
app.get('/me', async (req, res) => {
  const session = await auth.session(req);
  if (!session) return res.redirect('/auth/login');
  const me = await session.client.me.profile();
  res.append('Set-Cookie', session.cookies()).json(me);
});
```

### Sessions

By default tokens are kept in an AES-GCM encrypted, `HttpOnly`, `SameSite=Lax` cookie. After a refresh, `session.cookies()` holds the updated cookie and you must send it.

Pass a `store` to keep encrypted sessions on the server. The cookie then holds only a random ID, refreshes are saved automatically, and logout revokes the session.

```ts
createOAuth({ ...config, store: redisStore(redis), sessionMaxAge: 7 * 86400 });
```

Other options: `afterLogin`, `afterLogout`, `cookieName`, `client` (options for each session's client), `onLogin(token, request)` and `onError(error, request)`.

## TanStack Query

```tsx
import { useQuery, useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { createQueries } from 'spotify-node-wrapper/query';

const q = createQueries(spotify, { scope: userId });

const { data } = useQuery(q.query('tracks.get', trackId));
const liked = useInfiniteQuery(q.infinite('library.tracks', { limit: 50 }));
const save = useMutation({
  ...q.mutation('library.save'),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: q.all }),
});
save.mutate([['spotify:track:11dFghVXANMlKmJXsNCbNl']]);
```

These are plain option objects, so they work with every TanStack Query adapter. Give each user a distinct `scope`.

## Stores

One `Store` interface backs both tokens and caches.

```ts
import { memoryStore, webStorageStore, redisStore, ioredisStore, upstashStore, kvStore, tokenStore } from 'spotify-node-wrapper/stores';
import { fileStore, fileTokenStore } from 'spotify-node-wrapper/node';

const store = redisStore(redis, { prefix: 'myapp:' }); // node-redis v5+
new SpotifyClient({ tokenStore: tokenStore(store, `token:${userId}`) });
```

| Adapter | Backend |
| --- | --- |
| `memoryStore({ maxEntries })` | In-process LRU |
| `webStorageStore(storage?)` | `localStorage` or `sessionStorage` |
| `redisStore(client)` | node-redis |
| `ioredisStore(client)` | ioredis |
| `upstashStore(client)` | Upstash Redis |
| `kvStore(namespace)` | Cloudflare Workers KV |
| `fileStore(dir)`, `fileTokenStore(path)` | Files readable only by the owner |

For anything else, implement `get(key)`, `set(key, value, ttlMs?)` and `delete(key)`.

## Testing

```ts
import { createMockSpotify, fixture, mockError } from 'spotify-node-wrapper/testing';

const mock = createMockSpotify({
  handlers: {
    'me.profile': { display_name: 'Ada' },
    'library.tracks': [{ track: { name: 'One More Time' } }, {}],
    'player.state': null,
  },
});

mock.on('albums.get', ({ id }) => (id === 'gone' ? mockError(404) : { name: 'Discovery' }));
mock.failNext(429, { reason: 'QUOTA_EXCEEDED', retryAfter: 60 });

await myFeature(mock.client);
expect(mock.calls('library.save')).toHaveLength(1);

const track = fixture('Track', { name: 'Aerodynamic' });
```

Partial objects are filled in with sample data. An array given for a paginated method is served page by page. Unhandled methods return sample data, or 404 with `fallback: false`. The mock enforces Spotify's page and batch limits and tier restrictions. Pass `mock.fetch` to code that builds its own client.

## OpenTelemetry

```ts
import { trace, metrics } from '@opentelemetry/api';
import { otelMiddleware } from 'spotify-node-wrapper/otel';

const spotify = new SpotifyClient({
  middleware: [otelMiddleware({ tracer: trace.getTracer('app'), meter: metrics.getMeter('app') })],
});
```

Each attempt gets a client span named `spotify <operation>` with HTTP semantic attributes, and a `http.client.request.duration` measurement. Query strings are left out.
