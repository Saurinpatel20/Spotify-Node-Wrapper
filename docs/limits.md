# Tiers, quotas and rate limits

In December 2026 Spotify replaced Development Mode with the **Personal** tier and Extended Quota with the **Business** tier. Check your app's tier in the [Developer Dashboard](https://developer.spotify.com/dashboard).

```ts
const spotify = new SpotifyClient({ tier: 'business' }); // default 'personal'
```

The tier sets batch and page sizes:

| Limit | Personal | Business |
| --- | --- | --- |
| Tracks per batch | 100 | 50 |
| Search results per page | 10 | 50 |
| Artist albums per page | 10 | 10 |
| Playlist items per page | 100 | 100 |

Methods marked **Business tier only** in the [reference](./api.md), such as `artists.topTracks` and `browse.*`, return 403 on Personal. Response fields that only Business apps receive, such as `popularity`, are optional in the types.

## Rate limits

When Spotify returns 429, the client pauses all of its requests for `Retry-After` seconds and then retries. If the wait is longer than `retry.maxDelayMs`, calls fail immediately with `rate_limited`.

## Quotas

Personal apps share a quota per developer account. Batch lookups cost one unit per item, so they save time but not quota.

A `QUOTA_EXCEEDED` response is never retried. The call fails with `quota_exceeded`, and further calls to that endpoint fail locally until `Retry-After` has passed.

```ts
try {
  await spotify.search('jazz', 'album');
} catch (e) {
  if (e instanceof SpotifyError && e.code === 'quota_exceeded') showUnavailable(e.retryAfter);
  else throw e;
}
```

Turn on [caching](./performance.md#caching) to use less quota.

## Retries

Network errors, timeouts and 5xx responses are retried with jittered exponential backoff for requests that are safe to repeat. `POST` requests and `playlists.reorderItems` are only retried after a 429, because repeating them could add or skip twice.
