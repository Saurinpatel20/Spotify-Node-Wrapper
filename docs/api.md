# API reference

Generated from Spotify's OpenAPI specs. 73 methods cover every current operation in the Personal and Business tiers.

Every `id` accepts a bare ID, a `spotify:` URI or an `open.spotify.com` link. Every method also accepts the [call options](./performance.md#call-options) `signal`, `timeoutMs` and `cache`.

Methods returning `PagedRequest` can be awaited for one page, iterated with `for await`, or collected with `.all()`. See [Pagination](./usage.md#pagination).

- [albums](#albums)
- [artists](#artists)
- [tracks](#tracks)
- [shows](#shows)
- [episodes](#episodes)
- [audiobooks](#audiobooks)
- [chapters](#chapters)
- [library](#library)
- [me](#me)
- [playlists](#playlists)
- [player](#player)
- [search](#search)
- [browse](#browse)
- [users](#users)

## albums

### albums.get

Get Album. Get Spotify catalog information for a single album.

```ts
await spotify.albums.get('4aawyAB9vmqN3uQ7FjRGTy'); // Album
```

`GET /albums/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the album. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### albums.getMany

Get Several Albums. Get Spotify catalog information for multiple albums identified by their Spotify IDs.

```ts
await spotify.albums.getMany(['382ObEPsp2rxGrnsizN5TX']); // (Album | null)[]
```

`GET /albums` · Any length, sent 20 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the albums. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### albums.tracks

Get Album Tracks. Get Spotify catalog information about an album’s tracks.

```ts
await spotify.albums.tracks('4aawyAB9vmqN3uQ7FjRGTy'); // PagedRequest<SimplifiedTrack>
```

`GET /albums/{id}/tracks`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the album. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

## artists

### artists.get

Get Artist. Get Spotify catalog information for a single artist identified by their unique Spotify ID.

```ts
await spotify.artists.get('0TnOYISbd1XYRBk9myaseg'); // Artist
```

`GET /artists/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the artist. |

### artists.getMany

Get Several Artists. Get Spotify catalog information for several artists based on their Spotify IDs.

```ts
await spotify.artists.getMany(['2CIMQHirSU0MQqyYHq0eOx']); // (Artist | null)[]
```

`GET /artists` · Any length, sent 50 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the artists. |

### artists.albums

Get Artist's Albums. Get Spotify catalog information about an artist's albums.

```ts
await spotify.artists.albums('0TnOYISbd1XYRBk9myaseg'); // PagedRequest<ArtistDiscographyAlbum>
```

`GET /artists/{id}/albums`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the artist. |
| `include_groups` *(option)* | `'album' \| 'single' \| 'appears_on' \| 'compilation' \| readonly ('album' \| 'single' \| 'appears_on' \| 'compilation')[]` | List of keywords that will be used to filter the response. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 10. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### artists.topTracks

Get Artist's Top Tracks. Get Spotify catalog information about an artist's top tracks by country.

```ts
await spotify.artists.topTracks('0TnOYISbd1XYRBk9myaseg'); // Track[]
```

`GET /artists/{id}/top-tracks` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the artist. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### artists.related

Get Artist's Related Artists. Get Spotify catalog information about artists similar to a given artist.

```ts
await spotify.artists.related('0TnOYISbd1XYRBk9myaseg'); // Artist[]
```

`GET /artists/{id}/related-artists` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the artist. |

## tracks

### tracks.get

Get Track. Get Spotify catalog information for a single track identified by its unique Spotify ID.

```ts
await spotify.tracks.get('11dFghVXANMlKmJXsNCbNl'); // Track
```

`GET /tracks/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the track. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### tracks.getMany

Get Several Tracks. Get Spotify catalog information for multiple tracks based on their Spotify IDs.

```ts
await spotify.tracks.getMany(['7ouMYWpwJ422jRcDASZB7P']); // (Track | null)[]
```

`GET /tracks` · Any length, sent 100 (Business: 50) per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### tracks.audioFeatures

Get Track's Audio Features. Get audio feature information for a single track identified by its unique Spotify ID.

```ts
await spotify.tracks.audioFeatures('11dFghVXANMlKmJXsNCbNl'); // AudioFeatures
```

`GET /audio-features/{id}` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the track. |

### tracks.audioFeaturesMany

Get Several Tracks' Audio Features. Get audio features for multiple tracks based on their Spotify IDs.

```ts
await spotify.tracks.audioFeaturesMany(['7ouMYWpwJ422jRcDASZB7P']); // (AudioFeatures | null)[]
```

`GET /audio-features` · **Business tier only** · **Deprecated by Spotify** · Any length, sent 100 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the tracks. |

### tracks.audioAnalysis

Get Track's Audio Analysis. Get a low-level audio analysis for a track in the Spotify catalog.

```ts
await spotify.tracks.audioAnalysis('11dFghVXANMlKmJXsNCbNl'); // AudioAnalysis
```

`GET /audio-analysis/{id}` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the track. |

## shows

### shows.get

Get Show. Get Spotify catalog information for a single show identified by its unique Spotify ID.

```ts
await spotify.shows.get('38bS44xjbVVZ3No3ByF1dJ'); // Show
```

`GET /shows/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the show. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### shows.getMany

Get Several Shows. Get Spotify catalog information for several shows based on their Spotify IDs.

```ts
await spotify.shows.getMany(['5CfCWKI5pZ28U0uOzXkDHe']); // (SimplifiedShow | null)[]
```

`GET /shows` · Any length, sent 50 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the shows. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### shows.episodes

Get Show Episodes. Get episodes for a podcast or chapters for an audiobook.

```ts
await spotify.shows.episodes('38bS44xjbVVZ3No3ByF1dJ'); // PagedRequest<ShowEpisodeItem>
```

`GET /shows/{id}/episodes`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the show. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

## episodes

### episodes.get

Get Episode. Get Spotify catalog information for a single episode identified by its unique Spotify ID.

```ts
await spotify.episodes.get('512ojhOuo1ktJprKbVcKyQ'); // Episode
```

`GET /episodes/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the episode. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### episodes.getMany

Get Several Episodes. Get Spotify catalog information for several episodes based on their Spotify IDs.

```ts
await spotify.episodes.getMany(['77o6BIVlYM3msb4MMIL1jH']); // (Episode | null)[]
```

`GET /episodes` · Any length, sent 50 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the episodes. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

## audiobooks

### audiobooks.get

Get an Audiobook. Get Spotify catalog information for a single audiobook.

```ts
await spotify.audiobooks.get('7iHfbu1YPACw6oZPAFJtqe'); // Audiobook
```

`GET /audiobooks/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the audiobook. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### audiobooks.getMany

Get Several Audiobooks. Get Spotify catalog information for several audiobooks identified by their Spotify IDs.

```ts
await spotify.audiobooks.getMany(['18yVqkdbdRvS24c0Ilj2ci']); // (Audiobook | null)[]
```

`GET /audiobooks` · Any length, sent 50 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### audiobooks.chapters

Get Audiobook Chapters. Get Spotify catalog information about an audiobook's chapters.

```ts
await spotify.audiobooks.chapters('7iHfbu1YPACw6oZPAFJtqe'); // PagedRequest<SimplifiedChapter>
```

`GET /audiobooks/{id}/chapters`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the audiobook. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

## chapters

### chapters.get

Get a Chapter. Get Spotify catalog information for a single audiobook chapter.

```ts
await spotify.chapters.get('0D5wENdkdwbqlrHoaJ9g29'); // Chapter
```

`GET /chapters/{id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the chapter. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### chapters.getMany

Get Several Chapters. Get Spotify catalog information for several audiobook chapters identified by their Spotify IDs.

```ts
await spotify.chapters.getMany(['0IsXVP0JmcB2adSE338GkK']); // (Chapter | null)[]
```

`GET /chapters` · Any length, sent 50 per request

| Name | Type | Description |
| --- | --- | --- |
| `ids` | `readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

## library

### library.save

Save Items to Library. Add one or more items to the current user's library.

```ts
await spotify.library.save(['spotify:track:11dFghVXANMlKmJXsNCbNl']); // void
```

`PUT /me/library` · Scopes: `user-library-modify` or `user-follow-modify` or `playlist-modify-public` · Any length, sent 40 per request

| Name | Type | Description |
| --- | --- | --- |
| `uris` | `readonly string[]` | List of [Spotify URIs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |

### library.remove

Remove Items from Library. Remove one or more items from the current user's library.

```ts
await spotify.library.remove(['spotify:track:11dFghVXANMlKmJXsNCbNl']); // void
```

`DELETE /me/library` · Scopes: `user-library-modify` or `user-follow-modify` or `playlist-modify-public` · Any length, sent 40 per request

| Name | Type | Description |
| --- | --- | --- |
| `uris` | `readonly string[]` | List of [Spotify URIs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |

### library.contains

Check User's Saved Items. Check if one or more items are already saved in the current user's library.

```ts
await spotify.library.contains(['spotify:track:11dFghVXANMlKmJXsNCbNl']); // boolean[]
```

`GET /me/library/contains` · Scopes: `user-library-read` + `user-follow-read` + `playlist-read-private` · Any length, sent 40 per request

| Name | Type | Description |
| --- | --- | --- |
| `uris` | `readonly string[]` | List of [Spotify URIs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |

### library.albums

Get User's Saved Albums. Get a list of the albums saved in the current Spotify user's 'Your Music' library.

```ts
await spotify.library.albums(); // PagedRequest<SavedAlbum>
```

`GET /me/albums` · Scopes: `user-library-read`

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |

### library.tracks

Get User's Saved Tracks. Get a list of the songs saved in the current Spotify user's 'Your Music' library.

```ts
await spotify.library.tracks(); // PagedRequest<SavedTrack>
```

`GET /me/tracks` · Scopes: `user-library-read`

| Name | Type | Description |
| --- | --- | --- |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### library.episodes

Get User's Saved Episodes. Get a list of the episodes saved in the current Spotify user's library.

```ts
await spotify.library.episodes(); // PagedRequest<SavedEpisode>
```

`GET /me/episodes` · Scopes: `user-library-read`

| Name | Type | Description |
| --- | --- | --- |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### library.shows

Get User's Saved Shows. Get a list of shows saved in the current Spotify user's library.

```ts
await spotify.library.shows(); // PagedRequest<SavedShow>
```

`GET /me/shows` · Scopes: `user-library-read`

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### library.audiobooks

Get User's Saved Audiobooks. Get a list of the audiobooks saved in the current Spotify user's 'Your Music' library.

```ts
await spotify.library.audiobooks(); // PagedRequest<SimplifiedAudiobook>
```

`GET /me/audiobooks` · Scopes: `user-library-read`

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

## me

### me.profile

Get Current User's Profile. Get detailed profile information about the current user (including the current user's username).

```ts
await spotify.me.profile(); // PrivateUser
```

`GET /me` · Needs a user token

### me.topArtists

Get the current user's top artists. Get the current user's top artists or tracks based on calculated affinity.

```ts
await spotify.me.topArtists(); // PagedRequest<Artist>
```

`GET /me/top/{type}` · Scopes: `user-top-read`

| Name | Type | Description |
| --- | --- | --- |
| `time_range` *(option)* | `'long_term' \| 'medium_term' \| 'short_term'` | Over what time frame the affinities are computed. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### me.topTracks

Get the current user's top tracks. Get the current user's top artists or tracks based on calculated affinity.

```ts
await spotify.me.topTracks(); // PagedRequest<Track>
```

`GET /me/top/{type}` · Scopes: `user-top-read`

| Name | Type | Description |
| --- | --- | --- |
| `time_range` *(option)* | `'long_term' \| 'medium_term' \| 'short_term'` | Over what time frame the affinities are computed. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### me.followedArtists

Get Followed Artists. Get the current user's followed artists.

```ts
await spotify.me.followedArtists(); // PagedRequest<Artist, CursorPage<Artist>>
```

`GET /me/following` · Scopes: `user-follow-read`

| Name | Type | Description |
| --- | --- | --- |
| `after` *(option)* | `string` | The last artist ID retrieved from the previous request. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |

### me.playlists

Get Current User's Playlists. Get a list of the playlists owned or followed by the current Spotify user.

```ts
await spotify.me.playlists(); // PagedRequest<SimplifiedPlaylist>
```

`GET /me/playlists` · Scopes: `playlist-read-private`

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | 'The index of the first playlist to return. |

## playlists

### playlists.get

Get Playlist. Get a playlist owned by a Spotify user.

```ts
await spotify.playlists.get('3cEYpjA9oz9GiPac4AsH4n'); // Playlist
```

`GET /playlists/{playlist_id}`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `fields` *(option)* | `string` | Filters for the query: a comma-separated list of the fields to return. |
| `additional_types` *(option)* | `'track' \| 'episode' \| readonly ('track' \| 'episode')[]` | List of item types that your client supports besides the default `track` type. |

### playlists.create

Create Playlist. Create a playlist for the current Spotify user.

```ts
await spotify.playlists.create('Road trip'); // Playlist
```

`POST /me/playlists` · Scopes: `playlist-modify-public` + `playlist-modify-private`

| Name | Type | Description |
| --- | --- | --- |
| `name` | `string` | The name for the new playlist, for example `"Your Coolest Playlist"`. |
| `public` *(option)* | `boolean` | Whether the playlist is public. |
| `collaborative` *(option)* | `boolean` | Whether others can modify the playlist. Requires `public: false`. |
| `description` *(option)* | `string` | value for playlist description as displayed in Spotify Clients and in the Web API. |

### playlists.update

Change Playlist Details. Change a playlist's name and public/private state.

```ts
await spotify.playlists.update('3cEYpjA9oz9GiPac4AsH4n'); // void
```

`PUT /playlists/{playlist_id}` · Scopes: `playlist-modify-public` + `playlist-modify-private`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `name` *(option)* | `string` | The new name for the playlist, for example `"My New Playlist Title"` |
| `public` *(option)* | `boolean` | Whether the playlist is public. |
| `collaborative` *(option)* | `boolean` | Whether others can modify the playlist. Requires `public: false`. |
| `description` *(option)* | `string` | Value for playlist description as displayed in Spotify Clients and in the Web API. |

### playlists.items

Get Playlist Items. Get full details of the items of a playlist owned by a Spotify user.

```ts
await spotify.playlists.items('3cEYpjA9oz9GiPac4AsH4n'); // PagedRequest<PlaylistItem>
```

`GET /playlists/{playlist_id}/items` · Scopes: `playlist-read-private`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `fields` *(option)* | `string` | Filters for the query: a comma-separated list of the fields to return. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 100. |
| `offset` *(option)* | `number` | The index of the first item to return. |
| `additional_types` *(option)* | `'track' \| 'episode' \| readonly ('track' \| 'episode')[]` | List of item types that your client supports besides the default `track` type. |

### playlists.addItems

Add Items to Playlist. Add one or more items to a user's playlist.

```ts
await spotify.playlists.addItems('3cEYpjA9oz9GiPac4AsH4n', ['spotify:track:11dFghVXANMlKmJXsNCbNl']); // Snapshot
```

`POST /playlists/{playlist_id}/items` · Scopes: `playlist-modify-public` + `playlist-modify-private` · Any length, sent 100 per request

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `uris` | `readonly string[]` | List of [Spotify URIs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) to add. |
| `position` *(option)* | `number` | The position to insert the items, a zero-based index. |

### playlists.replaceItems

Replace all items in a playlist. Either reorder or replace items in a playlist depending on the request's parameters.

```ts
await spotify.playlists.replaceItems('3cEYpjA9oz9GiPac4AsH4n', ['spotify:track:11dFghVXANMlKmJXsNCbNl']); // Snapshot
```

`PUT /playlists/{playlist_id}/items` · Scopes: `playlist-modify-public` + `playlist-modify-private` · Any length, sent 100 per request

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `uris` | `readonly string[]` | The new contents of the playlist. An empty list clears it. |

### playlists.reorderItems

Reorder items in a playlist. Either reorder or replace items in a playlist depending on the request's parameters.

```ts
await spotify.playlists.reorderItems('3cEYpjA9oz9GiPac4AsH4n', 0, 0); // Snapshot
```

`PUT /playlists/{playlist_id}/items` · Scopes: `playlist-modify-public` + `playlist-modify-private`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `rangeStart` | `number` | The position of the first item to be reordered. |
| `insertBefore` | `number` | The position where the items should be inserted. |
| `range_length` *(option)* | `number` | The amount of items to be reordered. |
| `snapshot_id` *(option)* | `string` | The playlist's snapshot ID against which you want to make the changes. |

### playlists.removeItems

Remove Playlist Items. Remove one or more items from a user's playlist.

```ts
await spotify.playlists.removeItems('3cEYpjA9oz9GiPac4AsH4n', ['spotify:track:11dFghVXANMlKmJXsNCbNl']); // Snapshot
```

`DELETE /playlists/{playlist_id}/items` · Scopes: `playlist-modify-public` + `playlist-modify-private` · Any length, sent 100 per request

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `uris` | `readonly string[]` | An array of objects containing [Spotify URIs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the tracks or episodes to remove. |
| `snapshot_id` *(option)* | `string` | The playlist's snapshot ID against which you want to make the changes. |

### playlists.cover

Get Playlist Cover Image. Get the current image associated with a specific playlist.

```ts
await spotify.playlists.cover('3cEYpjA9oz9GiPac4AsH4n'); // Image[]
```

`GET /playlists/{playlist_id}/images`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |

### playlists.setCover

Add Custom Playlist Cover Image. Replace the image used to represent a specific playlist.

```ts
await spotify.playlists.setCover('3cEYpjA9oz9GiPac4AsH4n', jpegBytes); // void
```

`PUT /playlists/{playlist_id}/images` · Scopes: `ugc-image-upload` + `playlist-modify-public` + `playlist-modify-private`

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) of the playlist. |
| `image` | `string \| Uint8Array` | Base64-encoded JPEG, at most 256 KB once encoded. |

## player

### player.state

Get Playback State. Get information about the user’s current playback state, including track or episode, progress, and active device.

```ts
await spotify.player.state(); // PlaybackState | null
```

`GET /me/player` · Scopes: `user-read-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `additional_types` *(option)* | `'track' \| 'episode' \| readonly ('track' \| 'episode')[]` | List of item types that your client supports besides the default `track` type. |

### player.currentlyPlaying

Get Currently Playing Track. Get the object currently being played on the user's Spotify account.

```ts
await spotify.player.currentlyPlaying(); // CurrentlyPlaying | null
```

`GET /me/player/currently-playing` · Scopes: `user-read-currently-playing` or `user-read-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `additional_types` *(option)* | `'track' \| 'episode' \| readonly ('track' \| 'episode')[]` | List of item types that your client supports besides the default `track` type. |

### player.devices

Get Available Devices. Get information about a user’s available Spotify Connect devices.

```ts
await spotify.player.devices(); // Device[]
```

`GET /me/player/devices` · Scopes: `user-read-playback-state`

### player.transfer

Transfer Playback. Transfer playback to a new device and optionally begin playback.

```ts
await spotify.player.transfer('id'); // void
```

`PUT /me/player` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `deviceId` | `string` | The ID of the device to transfer playback to. |
| `play` *(option)* | `boolean` | **true**: ensure playback happens on new device. |

### player.play

Start/Resume Playback. Start a new context or resume current playback on the user's active device.

```ts
await spotify.player.play(); // void
```

`PUT /me/player/play` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |
| `context_uri` *(option)* | `string` | Optional. Spotify URI of the context to play. |
| `uris` *(option)* | `readonly string[]` | Optional. A JSON array of the Spotify track URIs to play. |
| `offset` *(option)* | `number \| { position: number } \| { uri: string }` | Optional. Indicates from where in the context playback should start. |
| `position_ms` *(option)* | `number` | Position in milliseconds to start playback at. |

### player.pause

Pause Playback. Pause playback on the user's account.

```ts
await spotify.player.pause(); // void
```

`PUT /me/player/pause` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.next

Skip To Next. Skips to next track in the user’s queue.

```ts
await spotify.player.next(); // void
```

`POST /me/player/next` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.previous

Skip To Previous. Skips to previous track in the user’s queue.

```ts
await spotify.player.previous(); // void
```

`POST /me/player/previous` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.seek

Seek To Position. Seeks to the given position in the user’s currently playing track.

```ts
await spotify.player.seek(25000); // void
```

`PUT /me/player/seek` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `positionMs` | `number` | The position in milliseconds to seek to. |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.repeat

Set Repeat Mode. Set the repeat mode for the user's playback.

```ts
await spotify.player.repeat('track'); // void
```

`PUT /me/player/repeat` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `state` | `'track' \| 'context' \| 'off'` | **track**, **context** or **off**. |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.volume

Set Playback Volume. Set the volume for the user’s current playback device.

```ts
await spotify.player.volume(50); // void
```

`PUT /me/player/volume` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `percent` | `number` | Volume from 0 to 100. |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.shuffle

Toggle Playback Shuffle. Toggle shuffle on or off for user’s playback.

```ts
await spotify.player.shuffle(true); // void
```

`PUT /me/player/shuffle` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `state` | `boolean` | **true** : Shuffle user's playback. |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

### player.recentlyPlayed

Get Recently Played Tracks. Get tracks from the current user's recently played tracks.

```ts
await spotify.player.recentlyPlayed(); // PagedRequest<PlayHistory, CursorPage<PlayHistory>>
```

`GET /me/player/recently-played` · Scopes: `user-read-recently-played`

| Name | Type | Description |
| --- | --- | --- |
| `market` *(option)* | `string` | Omit `market` to request `available_markets`. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `after` *(option)* | `number` | A Unix timestamp in milliseconds. |
| `before` *(option)* | `number` | A Unix timestamp in milliseconds. |

### player.queue

Get the User's Queue. Get the list of objects that make up the user's queue.

```ts
await spotify.player.queue(); // Queue
```

`GET /me/player/queue` · Scopes: `user-read-playback-state`

### player.enqueue

Add Item to Playback Queue. Add an item to be played next in the user's current playback queue.

```ts
await spotify.player.enqueue('spotify:track:4iV5W9uYEdYUVa79Axb7Rh'); // void
```

`POST /me/player/queue` · Scopes: `user-modify-playback-state`

| Name | Type | Description |
| --- | --- | --- |
| `uri` | `string` | The uri of the item to add to the queue. |
| `device_id` *(option)* | `string` | The id of the device this command is targeting. |

## search

### search

Search for Item. Get Spotify catalog information about albums, artists, playlists, tracks, shows, episodes or audiobooks that match a keyword string.

```ts
await spotify.search('Daft Punk', ['album']); // SearchResult<T>
```

`GET /search`

| Name | Type | Description |
| --- | --- | --- |
| `query` | `string` | Your search query. |
| `type` | `'album' \| 'artist' \| 'playlist' \| 'track' \| 'show' \| 'episode' \| 'audiobook' \| readonly ('album' \| 'artist' \| 'playlist' \| 'track' \| 'show' \| 'episode' \| 'audiobook')[]` | List of item types to search across. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of results to return in each item type. Max 10 (Business: 50). |
| `offset` *(option)* | `number` | The index of the first result to return. |
| `best_match` *(option)* | `boolean` | Include the best match across all requested item types alongside the results for each type. |
| `include_external` *(option)* | `'audio'` | If `include_external=audio` is specified it signals that the client can play externally hosted audio content, and marks the content as playable in the response. |

### searchAll

Page through search results of one type. Get Spotify catalog information about albums, artists, playlists, tracks, shows, episodes or audiobooks that match a keyword string.

```ts
await spotify.searchAll('Daft Punk', 'album'); // PagedRequest<SearchPages[T]>
```

`GET /search`

| Name | Type | Description |
| --- | --- | --- |
| `query` | `string` | Your search query. |
| `type` | `SearchType` | A comma-separated list of item types to search across. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `limit` *(option)* | `number` | The maximum number of results to return in each item type. Max 10 (Business: 50). |
| `offset` *(option)* | `number` | The index of the first result to return. |
| `include_external` *(option)* | `'audio'` | If `include_external=audio` is specified it signals that the client can play externally hosted audio content, and marks the content as playable in the response. |

## browse

### browse.categories

Get Several Browse Categories. Get a list of categories used to tag items in Spotify (on, for example, the Spotify player’s “Browse” tab).

```ts
await spotify.browse.categories(); // PagedRequest<Category>
```

`GET /browse/categories` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `locale` *(option)* | `string` | The desired language, consisting of an [ISO 639-1](http://en.wikipedia.org/wiki/ISO_639-1) language code and an [ISO 3166-1 alpha-2 country code](http://en.wikipedia.org/wiki/ISO_3166-1_alpha-2), joined by an underscore. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### browse.category

Get Single Browse Category. Get a single category used to tag items in Spotify (on, for example, the Spotify player’s “Browse” tab).

```ts
await spotify.browse.category('dinner'); // Category
```

`GET /browse/categories/{category_id}` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify category ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the category. |
| `locale` *(option)* | `string` | The desired language, consisting of an [ISO 639-1](http://en.wikipedia.org/wiki/ISO_639-1) language code and an [ISO 3166-1 alpha-2 country code](http://en.wikipedia.org/wiki/ISO_3166-1_alpha-2), joined by an underscore. |

### browse.categoryPlaylists

Get Category's Playlists. Get a list of Spotify playlists tagged with a particular category.

```ts
await spotify.browse.categoryPlaylists('dinner'); // PagedRequest<SimplifiedPlaylist>
```

`GET /browse/categories/{category_id}/playlists` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The [Spotify category ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for the category. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### browse.featuredPlaylists

Get Featured Playlists. Get a list of Spotify featured playlists (shown, for example, on a Spotify player's 'Browse' tab).

```ts
await spotify.browse.featuredPlaylists(); // PagedRequest<SimplifiedPlaylist>
```

`GET /browse/featured-playlists` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `locale` *(option)* | `string` | The desired language, consisting of an [ISO 639-1](http://en.wikipedia.org/wiki/ISO_639-1) language code and an [ISO 3166-1 alpha-2 country code](http://en.wikipedia.org/wiki/ISO_3166-1_alpha-2), joined by an underscore. |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### browse.newReleases

Get New Releases. Get a list of new album releases featured in Spotify (shown, for example, on a Spotify player’s “Browse” tab).

```ts
await spotify.browse.newReleases(); // PagedRequest<SimplifiedAlbum>
```

`GET /browse/new-releases` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first item to return. |

### browse.recommendations

Get Recommendations. Recommendations are generated based on the available information for a given seed entity and matched against similar artists and tracks.

```ts
await spotify.browse.recommendations(); // Recommendations
```

`GET /recommendations` · **Business tier only** · **Deprecated by Spotify**

| Name | Type | Description |
| --- | --- | --- |
| `limit` *(option)* | `number` | The target size of the list of recommended tracks. Max 100. |
| `market` *(option)* | `string` | An [ISO 3166-1 alpha-2 country code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2). |
| `seed_artists` *(option)* | `string \| readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for seed artists. |
| `seed_genres` *(option)* | `string \| readonly string[]` | List of any genres in the set of [available genre seeds](https://developer.spotify.com/documentation/web-api/reference/get-recommendation-genres). |
| `seed_tracks` *(option)* | `string \| readonly string[]` | List of [Spotify IDs](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids) for a seed track. |
| `min_acousticness` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_acousticness` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_acousticness` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_danceability` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_danceability` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_danceability` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_duration_ms` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_duration_ms` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_duration_ms` *(option)* | `number` | Target duration of the track (ms) |
| `min_energy` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_energy` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_energy` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_instrumentalness` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_instrumentalness` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_instrumentalness` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_key` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_key` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_key` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_liveness` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_liveness` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_liveness` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_loudness` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_loudness` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_loudness` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_mode` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_mode` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_mode` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_popularity` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_popularity` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_popularity` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_speechiness` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_speechiness` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_speechiness` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_tempo` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_tempo` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_tempo` *(option)* | `number` | Target tempo (BPM) |
| `min_time_signature` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_time_signature` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_time_signature` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |
| `min_valence` *(option)* | `number` | For each tunable track attribute, a hard floor on the selected track attribute’s value can be provided. |
| `max_valence` *(option)* | `number` | For each tunable track attribute, a hard ceiling on the selected track attribute’s value can be provided. |
| `target_valence` *(option)* | `number` | For each of the tunable track attributes (below) a target value may be provided. |

### browse.genreSeeds

Get Available Genre Seeds. Retrieve a list of available genres seed parameter values for [recommendations](https://developer.spotify.com/documentation/web-api/reference/get-recommendations).

```ts
await spotify.browse.genreSeeds(); // string[]
```

`GET /recommendations/available-genre-seeds` · **Business tier only** · **Deprecated by Spotify**

### browse.markets

Get Available Markets. Get the list of markets where Spotify is available.

```ts
await spotify.browse.markets(); // string[]
```

`GET /markets` · **Business tier only**

## users

### users.get

Get User's Profile. Get public profile information about a Spotify user.

```ts
await spotify.users.get('smedjan'); // PublicUser
```

`GET /users/{user_id}` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The user's [Spotify user ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |

### users.playlists

Get User's Playlists. Get a list of the playlists owned or followed by a Spotify user.

```ts
await spotify.users.playlists('smedjan'); // PagedRequest<SimplifiedPlaylist>
```

`GET /users/{user_id}/playlists` · Scopes: `playlist-read-private` + `playlist-read-collaborative` · **Business tier only**

| Name | Type | Description |
| --- | --- | --- |
| `id` | `string` | The user's [Spotify user ID](https://developer.spotify.com/documentation/web-api/concepts/spotify-uris-ids). |
| `limit` *(option)* | `number` | The maximum number of items to return. Max 50. |
| `offset` *(option)* | `number` | The index of the first playlist to return. |
