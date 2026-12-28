# Authentication

| Situation | Use |
| --- | --- |
| Public catalog data on a server | `new SpotifyClient({ clientId, clientSecret })` |
| A script acting as you | [`loginWithBrowser`](#scripts) |
| A web app with a backend | [`createOAuth`](./integrations.md#oauth) |
| A browser-only app | [`createAuthorizationRequest`](#browser-only-apps) |
| You already manage tokens | `new SpotifyClient({ auth })` |

Environment defaults: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`, `SPOTIFY_REFRESH_TOKEN`. `SPOTIFY_REFRESH_TOKEN` is ignored when you pass `token` or `tokenStore`, so one user's client never acts as another.

Never ship a client secret to a browser or mobile app.

## Keeping tokens fresh

`SpotifyClient` refreshes tokens 60 seconds before they expire (`refreshMarginMs`) and once more if Spotify answers 401. Concurrent calls share one refresh. Pass a `tokenStore` or an `onToken` callback to persist new tokens. Both are awaited before the token is used. Deleting the stored token signs the user out: running clients stop refreshing it, unless they were created with their own `token` or `refreshToken`.

```ts
const spotify = new SpotifyClient({
  refreshToken: process.env.SPOTIFY_REFRESH_TOKEN,
  onToken: (token) => db.save(token),
});
```

Spotify refresh tokens can expire, currently after six months for some apps. When that happens the stored token is deleted and calls fail with `reauth_required`. A client that held a user token never silently switches to an app-only token. Set `requireUser: true` to forbid app-only tokens entirely.

`TokenManager` exposes the same logic on its own and can be shared between clients through `auth`.

## Scripts

```ts
import { loginWithBrowser } from 'spotify-node-wrapper/node';

const token = await loginWithBrowser({
  scopes: ['user-top-read'],
  redirectUri: 'http://127.0.0.1:8888/callback',
});
```

This uses PKCE, so only a client ID is needed. Spotify requires a loopback IP such as `127.0.0.1`. `localhost` is rejected. With PKCE the port may differ from the registered one, and port `0` picks a free port.

## Browser-only apps

```ts
import { createAuthorizationRequest, completeAuthorization, SpotifyClient } from 'spotify-node-wrapper';
import { tokenStore, webStorageStore } from 'spotify-node-wrapper/stores';

const config = { clientId: 'YOUR_ID', redirectUri: 'https://example.com/callback' };

// Sign in
const { url, state, codeVerifier } = await createAuthorizationRequest({ ...config, scopes: ['user-read-playback-state'] });
sessionStorage.setItem('flow', JSON.stringify({ state, codeVerifier }));
location.assign(url);

// On /callback
const store = tokenStore(webStorageStore());
await store.set(await completeAuthorization(location.href, JSON.parse(sessionStorage.getItem('flow')!), config));
sessionStorage.removeItem('flow');

const spotify = new SpotifyClient({ clientId: config.clientId, tokenStore: store, requireUser: true });
```

## Your own tokens

```ts
new SpotifyClient({ auth: accessToken });
new SpotifyClient({ auth: async () => (await fetch('/api/spotify-token')).text() });
new SpotifyClient({ auth: { getAccessToken, invalidate: (rejected) => true } });
```

## Low-level helpers

`getClientCredentialsToken`, `authorizeUrl`, `createPkce`, `exchangeCode` and `refreshToken` map directly onto Spotify's OAuth endpoints.
