const catalog = (ns, type, extra = {}) => ({
  [`${ns}.get`]: { op: `GET /${ns}/{id}`, ref: type, coalesce: ns === 'shows' ? undefined : `${ns}.getMany` },
  [`${ns}.getMany`]: { op: `GET /${ns}`, ref: type },
  ...extra,
});

export const operations = {
  ...catalog('albums', 'album', {
    'albums.tracks': { op: 'GET /albums/{id}/tracks', ref: 'album' },
  }),
  ...catalog('artists', 'artist', {
    'artists.albums': { op: 'GET /artists/{id}/albums', ref: 'artist' },
    'artists.topTracks': { op: 'GET /artists/{id}/top-tracks', ref: 'artist', unwrap: 'tracks' },
    'artists.related': { op: 'GET /artists/{id}/related-artists', ref: 'artist', unwrap: 'artists' },
  }),
  ...catalog('tracks', 'track', {
    'tracks.audioFeatures': { op: 'GET /audio-features/{id}', ref: 'track', coalesce: 'tracks.audioFeaturesMany' },
    'tracks.audioFeaturesMany': { op: 'GET /audio-features', ref: 'track' },
    'tracks.audioAnalysis': { op: 'GET /audio-analysis/{id}', ref: 'track' },
  }),
  ...catalog('shows', 'show', {
    'shows.episodes': { op: 'GET /shows/{id}/episodes', ref: 'show' },
  }),
  ...catalog('episodes', 'episode'),
  ...catalog('audiobooks', 'audiobook', {
    'audiobooks.chapters': { op: 'GET /audiobooks/{id}/chapters', ref: 'audiobook' },
  }),
  ...catalog('chapters', 'chapter'),

  'library.save': { op: 'PUT /me/library', uri: 'any' },
  'library.remove': { op: 'DELETE /me/library', uri: 'any' },
  'library.contains': { op: 'GET /me/library/contains', uri: 'any' },
  'library.albums': { op: 'GET /me/albums' },
  'library.tracks': { op: 'GET /me/tracks' },
  'library.episodes': { op: 'GET /me/episodes' },
  'library.shows': { op: 'GET /me/shows' },
  'library.audiobooks': { op: 'GET /me/audiobooks' },

  'me.profile': { op: 'GET /me' },
  'me.topArtists': { op: 'GET /me/top/{type}', fixed: { type: 'artists' }, summary: "Get the current user's top artists", returns: 'Page<Artist>' },
  'me.topTracks': { op: 'GET /me/top/{type}', fixed: { type: 'tracks' }, summary: "Get the current user's top tracks", returns: 'Page<Track>' },
  'me.followedArtists': { op: 'GET /me/following', fixed: { type: 'artist' }, unwrap: 'artists' },
  'me.playlists': { op: 'GET /me/playlists' },

  'playlists.get': { op: 'GET /playlists/{playlist_id}', ref: 'playlist' },
  'playlists.create': { op: 'POST /me/playlists' },
  'playlists.update': { op: 'PUT /playlists/{playlist_id}', ref: 'playlist' },
  'playlists.items': { op: 'GET /playlists/{playlist_id}/items', ref: 'playlist' },
  'playlists.addItems': { op: 'POST /playlists/{playlist_id}/items', ref: 'playlist', args: ['playlist_id', 'uris'], uri: 'track', chunk: { param: 'uris', size: 100 } },
  'playlists.replaceItems': { op: 'PUT /playlists/{playlist_id}/items', ref: 'playlist', args: ['playlist_id', 'uris'], only: ['uris'], uri: 'track', chunk: { param: 'uris', size: 100 }, summary: 'Replace all items in a playlist' },
  'playlists.reorderItems': { op: 'PUT /playlists/{playlist_id}/items', ref: 'playlist', args: ['playlist_id', 'range_start', 'insert_before'], only: ['range_start', 'insert_before', 'range_length', 'snapshot_id'], unsafe: true, summary: 'Reorder items in a playlist' },
  'playlists.removeItems': { op: 'DELETE /playlists/{playlist_id}/items', ref: 'playlist', args: ['playlist_id', 'items'], uri: 'track', chunk: { param: 'items', size: 100 } },
  'playlists.cover': { op: 'GET /playlists/{playlist_id}/images', ref: 'playlist' },
  'playlists.setCover': { op: 'PUT /playlists/{playlist_id}/images', ref: 'playlist', args: ['playlist_id', 'image'] },

  'player.state': { op: 'GET /me/player' },
  'player.currentlyPlaying': { op: 'GET /me/player/currently-playing' },
  'player.devices': { op: 'GET /me/player/devices', unwrap: 'devices' },
  'player.transfer': { op: 'PUT /me/player', args: ['device_ids'] },
  'player.play': { op: 'PUT /me/player/play', uri: 'track' },
  'player.pause': { op: 'PUT /me/player/pause' },
  'player.next': { op: 'POST /me/player/next' },
  'player.previous': { op: 'POST /me/player/previous' },
  'player.seek': { op: 'PUT /me/player/seek' },
  'player.repeat': { op: 'PUT /me/player/repeat' },
  'player.volume': { op: 'PUT /me/player/volume' },
  'player.shuffle': { op: 'PUT /me/player/shuffle' },
  'player.recentlyPlayed': { op: 'GET /me/player/recently-played' },
  'player.queue': { op: 'GET /me/player/queue' },
  'player.enqueue': { op: 'POST /me/player/queue', uri: 'track' },

  search: { op: 'GET /search', args: ['q', 'type'] },
  searchAll: { op: 'GET /search', args: ['q', 'type'], omit: ['best_match'], single: true, summary: 'Page through search results of one type' },

  'browse.categories': { op: 'GET /browse/categories', unwrap: 'categories' },
  'browse.category': { op: 'GET /browse/categories/{category_id}' },
  'browse.categoryPlaylists': { op: 'GET /browse/categories/{category_id}/playlists', unwrap: 'playlists' },
  'browse.featuredPlaylists': { op: 'GET /browse/featured-playlists', unwrap: 'playlists' },
  'browse.newReleases': { op: 'GET /browse/new-releases', unwrap: 'albums' },
  'browse.recommendations': { op: 'GET /recommendations' },
  'browse.genreSeeds': { op: 'GET /recommendations/available-genre-seeds', unwrap: 'genres' },
  'browse.markets': { op: 'GET /markets', unwrap: 'markets' },

  'users.get': { op: 'GET /users/{user_id}', ref: 'user' },
  'users.playlists': { op: 'GET /users/{user_id}/playlists', ref: 'user' },
};
