# Migrating from 2.x and 3.x

## Keep the old API

Change the import path. All 93 helpers and the 3.x `SpotifyClient` are still there.

```js
import { getAlbum, SpotifyClient } from 'spotify-node-wrapper/legacy';
```

The [3.x README](https://github.com/Saurinpatel20/Spotify-Node-Wrapper/blob/bb9fa7c/README.md) documents that API. Coming from 2.x, note that 3.0 already moved to Node's built-in `fetch` and that `getSpotifyAccessToken` throws on failure.

The legacy entry also received these fixes:

- `getFollowedArtists` sends the required `type=artist`.
- `addItemToPlaybackQueue` sends `uri` as a query parameter.
- `getPlaybackState` and `getCurrentlyPlayingTrack` resolve to `null` when nothing is playing.
- Player and playlist mutations return Spotify's error instead of `undefined`.
- `getSeveral*` throws on errors other than 400 and 404 instead of returning `null`.
- `POST` requests and `QUOTA_EXCEEDED` responses are not retried.
- Tokens are only sent to `api.spotify.com`.

## Move to 4.0

```js
// Before
const album = await getAlbum(accessToken, id);
const tracks = await spotify.getAll('me/tracks');

// After
const spotify = new SpotifyClient({ auth: accessToken });
const album = await spotify.albums.get(id);
const tracks = await spotify.library.tracks().all();
```

| Before | After |
| --- | --- |
| Errors returned as `{ error }` or `{ status: "400" }` | Thrown as `SpotifyError` |
| Mutations return `{ status, message }` | `undefined`, or `{ snapshot_id }` for playlist items |
| `{ tracks: [...] }`, `{ devices: [...] }` | The array itself |
| `new SpotifyClient({ accessToken })` | `new SpotifyClient({ auth: accessToken })` |
| `new SpotifyClient({ http: { maxRetries } })` | `new SpotifyClient({ retry: { maxRetries } })` |
| `configureHttp()` | Per-client options |
| `SpotifyApiError` | `SpotifyError` |
| `generatePkcePair()` (sync) | `await createPkce()` |
| `getAuthorizationUrl()` | `authorizeUrl()` |
| `exchangeAuthorizationCode()` | `exchangeCode()` |
| `refreshAccessToken()` | `refreshToken()` |
| `authorizeWithLocalServer()` | `loginWithBrowser()` from `/node` |
| `createTokenManager()` | `new TokenManager()` |
| `startPlayback(device, { contextUri, positionMs })` | `player.play({ device_id, context_uri, position_ms })` |
| `CLIENT_ID`, `CLIENT_SECRET`, `REDIRECT_URI` | `SPOTIFY_`-prefixed names |
| Node 18+ | Node 22+ |

Per-type save and follow helpers are replaced by `library.*`, which takes URIs: `library.save(ids.map((id) => toUri(id, 'track')))`.

## Method map

| 3.x | 4.0 |
| --- | --- |
| `getAlbum` | `albums.get` |
| `getSeveralAlbums` | `albums.getMany` |
| `getAlbumTracks` | `albums.tracks` |
| `getUsersSavedAlbums` | `library.albums` |
| `saveAlbumsForCurrentUser` | `library.save` |
| `removeUsersSavedAlbums` | `library.remove` |
| `checkUsersSavedAlbums` | `library.contains` |
| `getNewReleases` | `browse.newReleases` |
| `getArtist` | `artists.get` |
| `getSeveralArtists` | `artists.getMany` |
| `getArtistsAlbums` | `artists.albums` |
| `getArtistTopTracks` | `artists.topTracks` |
| `getArtistsRelatedArtists` | `artists.related` |
| `getAudiobook` | `audiobooks.get` |
| `getSeveralAudiobooks` | `audiobooks.getMany` |
| `getAudiobookChapters` | `audiobooks.chapters` |
| `getUsersSavedAudiobooks` | `library.audiobooks` |
| `saveAudiobooksForCurrentUser` | `library.save` |
| `removeUsersSavedAudiobooks` | `library.remove` |
| `checkUsersSavedAudiobooks` | `library.contains` |
| `getSeveralBrowseCategories` | `browse.categories` |
| `getSingleBrowseCategory` | `browse.category` |
| `getSingleChapter` | `chapters.get` |
| `getSeveralChapters` | `chapters.getMany` |
| `getEpisode` | `episodes.get` |
| `getSeveralEpisodes` | `episodes.getMany` |
| `getUsersSavedEpisodes` | `library.episodes` |
| `saveEpisodesForCurrentUser` | `library.save` |
| `removeUsersSavedEpisodes` | `library.remove` |
| `checkUsersSavedEpisodes` | `library.contains` |
| `getAvailableGenreSeeds` | `browse.genreSeeds` |
| `saveToLibrary` | `library.save` |
| `removeFromLibrary` | `library.remove` |
| `checkLibraryContains` | `library.contains` |
| `getAvailableMarkets` | `browse.markets` |
| `getNext` | [Pagination](./usage.md#pagination) |
| `getPlaybackState` | `player.state` |
| `transferPlayback` | `player.transfer` |
| `getAvailableDevices` | `player.devices` |
| `getCurrentlyPlayingTrack` | `player.currentlyPlaying` |
| `startPlayback` | `player.play` |
| `pausePlayback` | `player.pause` |
| `skipToNextTrack` | `player.next` |
| `skipToPreviousTrack` | `player.previous` |
| `seekToPosition` | `player.seek` |
| `setRepeatMode` | `player.repeat` |
| `setPlaybackVolume` | `player.volume` |
| `togglePlaybackShuffle` | `player.shuffle` |
| `getRecentlyPlayedTracks` | `player.recentlyPlayed` |
| `getUserQueue` | `player.queue` |
| `addItemToPlaybackQueue` | `player.enqueue` |
| `getPlaylist` | `playlists.get` |
| `changePlaylistDetails` | `playlists.update` |
| `getPlaylistItems` | `playlists.items` |
| `updatePlaylistItems` | `playlists.replaceItems` or `playlists.reorderItems` |
| `addItemsToPlaylist` | `playlists.addItems` |
| `removePlaylistItems` | `playlists.removeItems` |
| `getCurrentUserPlaylists` | `me.playlists` |
| `getUserPlaylists` | `users.playlists` |
| `createPlaylist` | `playlists.create` |
| `createPlaylistForCurrentUser` | `playlists.create` |
| `getFeaturedPlaylists` | `browse.featuredPlaylists` |
| `getCategoryPlaylists` | `browse.categoryPlaylists` |
| `getPlaylistCoverImage` | `playlists.cover` |
| `addCustomPlaylistCoverImage` | `playlists.setCover` |
| `searchForItem` | `search` |
| `getShow` | `shows.get` |
| `getSeveralShows` | `shows.getMany` |
| `getShowEpisodes` | `shows.episodes` |
| `getUsersSavedShows` | `library.shows` |
| `saveShowsForCurrentUser` | `library.save` |
| `removeUsersSavedShows` | `library.remove` |
| `checkUsersSavedShows` | `library.contains` |
| `getTrack` | `tracks.get` |
| `getSeveralTracks` | `tracks.getMany` |
| `getUsersSavedTracks` | `library.tracks` |
| `saveTracksForCurrentUser` | `library.save` |
| `removeUsersSavedTracks` | `library.remove` |
| `checkUsersSavedTracks` | `library.contains` |
| `getTracksAudioFeatures` | `tracks.audioFeaturesMany` |
| `getTrackAudioFeatures` | `tracks.audioFeatures` |
| `getTrackAudioAnalysis` | `tracks.audioAnalysis` |
| `getRecommendations` | `browse.recommendations` |
| `getCurrentUserProfile` | `me.profile` |
| `getUsersTopItems` | `me.topArtists` or `me.topTracks` |
| `getUserProfile` | `users.get` |
| `followPlaylist` | `library.save` |
| `unfollowPlaylist` | `library.remove` |
| `getFollowedArtists` | `me.followedArtists` |
| `followArtistsOrUsers` | `library.save` |
| `unfollowArtistsOrUsers` | `library.remove` |
| `checkUserFollowsArtistsOrUsers` | `library.contains` |
| `checkUsersFollowPlaylist` | `library.contains` |
