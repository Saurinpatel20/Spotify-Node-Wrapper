import type { CallOptions, DeepPartial, PagedRequest } from '../client.js';
import type { Album, Artist, ArtistDiscographyAlbum, AudioAnalysis, AudioFeatures, Audiobook, Category, Chapter, CurrentlyPlaying, CursorPage, Device, Episode, Image, PlayHistory, PlaybackState, Playlist, PlaylistItem, PrivateUser, PublicUser, Queue, Recommendations, SavedAlbum, SavedEpisode, SavedShow, SavedTrack, SearchPages, SearchResult, SearchType, Show, ShowEpisodeItem, SimplifiedAlbum, SimplifiedAudiobook, SimplifiedChapter, SimplifiedPlaylist, SimplifiedShow, SimplifiedTrack, Snapshot, Track } from './models.js';

export interface AlbumsGetOptions extends CallOptions {
  market?: string;
}

export interface AlbumsGetManyOptions extends CallOptions {
  market?: string;
}

export interface AlbumsTracksOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
}

export interface ArtistsAlbumsOptions extends CallOptions {
  include_groups?: 'album' | 'single' | 'appears_on' | 'compilation' | readonly ('album' | 'single' | 'appears_on' | 'compilation')[];
  market?: string;
  limit?: number;
  offset?: number;
}

export interface ArtistsTopTracksOptions extends CallOptions {
  market?: string;
}

export interface TracksGetOptions extends CallOptions {
  market?: string;
}

export interface TracksGetManyOptions extends CallOptions {
  market?: string;
}

export interface ShowsGetOptions extends CallOptions {
  market?: string;
}

export interface ShowsGetManyOptions extends CallOptions {
  market?: string;
}

export interface ShowsEpisodesOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
}

export interface EpisodesGetOptions extends CallOptions {
  market?: string;
}

export interface EpisodesGetManyOptions extends CallOptions {
  market?: string;
}

export interface AudiobooksGetOptions extends CallOptions {
  market?: string;
}

export interface AudiobooksGetManyOptions extends CallOptions {
  market?: string;
}

export interface AudiobooksChaptersOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
}

export interface ChaptersGetOptions extends CallOptions {
  market?: string;
}

export interface ChaptersGetManyOptions extends CallOptions {
  market?: string;
}

export interface LibraryAlbumsOptions extends CallOptions {
  limit?: number;
  offset?: number;
  market?: string;
}

export interface LibraryTracksOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
}

export interface LibraryEpisodesOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
}

export interface LibraryShowsOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface LibraryAudiobooksOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface MeTopArtistsOptions extends CallOptions {
  time_range?: 'long_term' | 'medium_term' | 'short_term';
  limit?: number;
  offset?: number;
}

export interface MeTopTracksOptions extends CallOptions {
  time_range?: 'long_term' | 'medium_term' | 'short_term';
  limit?: number;
  offset?: number;
}

export interface MeFollowedArtistsOptions extends CallOptions {
  after?: string;
  limit?: number;
}

export interface MePlaylistsOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface PlaylistsGetOptions extends CallOptions {
  market?: string;
  fields?: string;
  additional_types?: 'track' | 'episode' | readonly ('track' | 'episode')[];
}

export interface PlaylistsCreateOptions extends CallOptions {
  public?: boolean;
  collaborative?: boolean;
  description?: string;
}

export interface PlaylistsUpdateOptions extends CallOptions {
  name?: string;
  public?: boolean;
  collaborative?: boolean;
  description?: string;
}

export interface PlaylistsItemsOptions extends CallOptions {
  market?: string;
  fields?: string;
  limit?: number;
  offset?: number;
  additional_types?: 'track' | 'episode' | readonly ('track' | 'episode')[];
}

export interface PlaylistsAddItemsOptions extends CallOptions {
  position?: number;
}

export interface PlaylistsReorderItemsOptions extends CallOptions {
  range_length?: number;
  snapshot_id?: string;
}

export interface PlaylistsRemoveItemsOptions extends CallOptions {
  snapshot_id?: string;
}

export interface PlayerStateOptions extends CallOptions {
  market?: string;
  additional_types?: 'track' | 'episode' | readonly ('track' | 'episode')[];
}

export interface PlayerCurrentlyPlayingOptions extends CallOptions {
  market?: string;
  additional_types?: 'track' | 'episode' | readonly ('track' | 'episode')[];
}

export interface PlayerTransferOptions extends CallOptions {
  play?: boolean;
}

export interface PlayerPlayOptions extends CallOptions {
  device_id?: string;
  context_uri?: string;
  uris?: readonly string[];
  offset?: number | { position: number } | { uri: string };
  position_ms?: number;
}

export interface PlayerPauseOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerNextOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerPreviousOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerSeekOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerRepeatOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerVolumeOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerShuffleOptions extends CallOptions {
  device_id?: string;
}

export interface PlayerRecentlyPlayedOptions extends CallOptions {
  market?: string;
  limit?: number;
  after?: number;
  before?: number;
}

export interface PlayerEnqueueOptions extends CallOptions {
  device_id?: string;
}

export interface SearchOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
  best_match?: boolean;
  include_external?: 'audio';
}

export interface SearchAllOptions extends CallOptions {
  market?: string;
  limit?: number;
  offset?: number;
  include_external?: 'audio';
}

export interface BrowseCategoriesOptions extends CallOptions {
  locale?: string;
  limit?: number;
  offset?: number;
}

export interface BrowseCategoryOptions extends CallOptions {
  locale?: string;
}

export interface BrowseCategoryPlaylistsOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface BrowseFeaturedPlaylistsOptions extends CallOptions {
  locale?: string;
  limit?: number;
  offset?: number;
}

export interface BrowseNewReleasesOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface BrowseRecommendationsOptions extends CallOptions {
  limit?: number;
  market?: string;
  seed_artists?: string | readonly string[];
  seed_genres?: string | readonly string[];
  seed_tracks?: string | readonly string[];
  min_acousticness?: number;
  max_acousticness?: number;
  target_acousticness?: number;
  min_danceability?: number;
  max_danceability?: number;
  target_danceability?: number;
  min_duration_ms?: number;
  max_duration_ms?: number;
  target_duration_ms?: number;
  min_energy?: number;
  max_energy?: number;
  target_energy?: number;
  min_instrumentalness?: number;
  max_instrumentalness?: number;
  target_instrumentalness?: number;
  min_key?: number;
  max_key?: number;
  target_key?: number;
  min_liveness?: number;
  max_liveness?: number;
  target_liveness?: number;
  min_loudness?: number;
  max_loudness?: number;
  target_loudness?: number;
  min_mode?: number;
  max_mode?: number;
  target_mode?: number;
  min_popularity?: number;
  max_popularity?: number;
  target_popularity?: number;
  min_speechiness?: number;
  max_speechiness?: number;
  target_speechiness?: number;
  min_tempo?: number;
  max_tempo?: number;
  target_tempo?: number;
  min_time_signature?: number;
  max_time_signature?: number;
  target_time_signature?: number;
  min_valence?: number;
  max_valence?: number;
  target_valence?: number;
}

export interface UsersPlaylistsOptions extends CallOptions {
  limit?: number;
  offset?: number;
}

export interface AlbumsApi {
  /** Get Album. */
  get(id: string, options?: AlbumsGetOptions): Promise<Album>;
  /** Get Several Albums. */
  getMany(ids: readonly string[], options?: AlbumsGetManyOptions): Promise<(Album | null)[]>;
  /** Get Album Tracks. */
  tracks(id: string, options?: AlbumsTracksOptions): PagedRequest<SimplifiedTrack>;
}

export interface ArtistsApi {
  /** Get Artist. */
  get(id: string, options?: CallOptions): Promise<Artist>;
  /** Get Several Artists. */
  getMany(ids: readonly string[], options?: CallOptions): Promise<(Artist | null)[]>;
  /** Get Artist's Albums. */
  albums(id: string, options?: ArtistsAlbumsOptions): PagedRequest<ArtistDiscographyAlbum>;
  /** Get Artist's Top Tracks. Business tier only. */
  topTracks(id: string, options?: ArtistsTopTracksOptions): Promise<Track[]>;
  /** Get Artist's Related Artists. Business tier only. @deprecated */
  related(id: string, options?: CallOptions): Promise<Artist[]>;
}

export interface TracksApi {
  /** Get Track. */
  get(id: string, options?: TracksGetOptions): Promise<Track>;
  /** Get Several Tracks. */
  getMany(ids: readonly string[], options?: TracksGetManyOptions): Promise<(Track | null)[]>;
  /** Get Track's Audio Features. Business tier only. @deprecated */
  audioFeatures(id: string, options?: CallOptions): Promise<AudioFeatures>;
  /** Get Several Tracks' Audio Features. Business tier only. @deprecated */
  audioFeaturesMany(ids: readonly string[], options?: CallOptions): Promise<(AudioFeatures | null)[]>;
  /** Get Track's Audio Analysis. Business tier only. @deprecated */
  audioAnalysis(id: string, options?: CallOptions): Promise<AudioAnalysis>;
}

export interface ShowsApi {
  /** Get Show. */
  get(id: string, options?: ShowsGetOptions): Promise<Show>;
  /** Get Several Shows. */
  getMany(ids: readonly string[], options?: ShowsGetManyOptions): Promise<(SimplifiedShow | null)[]>;
  /** Get Show Episodes. */
  episodes(id: string, options?: ShowsEpisodesOptions): PagedRequest<ShowEpisodeItem>;
}

export interface EpisodesApi {
  /** Get Episode. */
  get(id: string, options?: EpisodesGetOptions): Promise<Episode>;
  /** Get Several Episodes. */
  getMany(ids: readonly string[], options?: EpisodesGetManyOptions): Promise<(Episode | null)[]>;
}

export interface AudiobooksApi {
  /** Get an Audiobook. */
  get(id: string, options?: AudiobooksGetOptions): Promise<Audiobook>;
  /** Get Several Audiobooks. */
  getMany(ids: readonly string[], options?: AudiobooksGetManyOptions): Promise<(Audiobook | null)[]>;
  /** Get Audiobook Chapters. */
  chapters(id: string, options?: AudiobooksChaptersOptions): PagedRequest<SimplifiedChapter>;
}

export interface ChaptersApi {
  /** Get a Chapter. */
  get(id: string, options?: ChaptersGetOptions): Promise<Chapter>;
  /** Get Several Chapters. */
  getMany(ids: readonly string[], options?: ChaptersGetManyOptions): Promise<(Chapter | null)[]>;
}

export interface LibraryApi {
  /** Save Items to Library. */
  save(uris: readonly string[], options?: CallOptions): Promise<void>;
  /** Remove Items from Library. */
  remove(uris: readonly string[], options?: CallOptions): Promise<void>;
  /** Check User's Saved Items. */
  contains(uris: readonly string[], options?: CallOptions): Promise<boolean[]>;
  /** Get User's Saved Albums. */
  albums(options?: LibraryAlbumsOptions): PagedRequest<SavedAlbum>;
  /** Get User's Saved Tracks. */
  tracks(options?: LibraryTracksOptions): PagedRequest<SavedTrack>;
  /** Get User's Saved Episodes. */
  episodes(options?: LibraryEpisodesOptions): PagedRequest<SavedEpisode>;
  /** Get User's Saved Shows. */
  shows(options?: LibraryShowsOptions): PagedRequest<SavedShow>;
  /** Get User's Saved Audiobooks. */
  audiobooks(options?: LibraryAudiobooksOptions): PagedRequest<SimplifiedAudiobook>;
}

export interface MeApi {
  /** Get Current User's Profile. */
  profile(options?: CallOptions): Promise<PrivateUser>;
  /** Get the current user's top artists. */
  topArtists(options?: MeTopArtistsOptions): PagedRequest<Artist>;
  /** Get the current user's top tracks. */
  topTracks(options?: MeTopTracksOptions): PagedRequest<Track>;
  /** Get Followed Artists. */
  followedArtists(options?: MeFollowedArtistsOptions): PagedRequest<Artist, CursorPage<Artist>>;
  /** Get Current User's Playlists. */
  playlists(options?: MePlaylistsOptions): PagedRequest<SimplifiedPlaylist>;
}

export interface PlaylistsApi {
  /** Get Playlist. */
  get(id: string, options: PlaylistsGetOptions & { fields: string }): Promise<DeepPartial<Playlist>>;
  get(id: string, options?: PlaylistsGetOptions & { fields?: undefined }): Promise<Playlist>;
  get(id: string, options?: PlaylistsGetOptions): Promise<DeepPartial<Playlist>>;
  /** Create Playlist. */
  create(name: string, options?: PlaylistsCreateOptions): Promise<Playlist>;
  /** Change Playlist Details. */
  update(id: string, options?: PlaylistsUpdateOptions): Promise<void>;
  /** Get Playlist Items. */
  items(id: string, options: PlaylistsItemsOptions & { fields: string }): PagedRequest<DeepPartial<PlaylistItem>>;
  items(id: string, options?: PlaylistsItemsOptions & { fields?: undefined }): PagedRequest<PlaylistItem>;
  items(id: string, options?: PlaylistsItemsOptions): PagedRequest<DeepPartial<PlaylistItem>>;
  /** Add Items to Playlist. */
  addItems(id: string, uris: readonly string[], options?: PlaylistsAddItemsOptions): Promise<Snapshot>;
  /** Replace all items in a playlist. */
  replaceItems(id: string, uris: readonly string[], options?: CallOptions): Promise<Snapshot>;
  /** Reorder items in a playlist. */
  reorderItems(id: string, rangeStart: number, insertBefore: number, options?: PlaylistsReorderItemsOptions): Promise<Snapshot>;
  /** Remove Playlist Items. */
  removeItems(id: string, uris: readonly string[], options?: PlaylistsRemoveItemsOptions): Promise<Snapshot>;
  /** Get Playlist Cover Image. */
  cover(id: string, options?: CallOptions): Promise<Image[]>;
  /** Add Custom Playlist Cover Image. */
  setCover(id: string, image: string | Uint8Array, options?: CallOptions): Promise<void>;
}

export interface PlayerApi {
  /** Get Playback State. */
  state(options?: PlayerStateOptions): Promise<PlaybackState | null>;
  /** Get Currently Playing Track. */
  currentlyPlaying(options?: PlayerCurrentlyPlayingOptions): Promise<CurrentlyPlaying | null>;
  /** Get Available Devices. */
  devices(options?: CallOptions): Promise<Device[]>;
  /** Transfer Playback. */
  transfer(deviceId: string, options?: PlayerTransferOptions): Promise<void>;
  /** Start/Resume Playback. */
  play(options?: PlayerPlayOptions): Promise<void>;
  /** Pause Playback. */
  pause(options?: PlayerPauseOptions): Promise<void>;
  /** Skip To Next. */
  next(options?: PlayerNextOptions): Promise<void>;
  /** Skip To Previous. */
  previous(options?: PlayerPreviousOptions): Promise<void>;
  /** Seek To Position. */
  seek(positionMs: number, options?: PlayerSeekOptions): Promise<void>;
  /** Set Repeat Mode. */
  repeat(state: 'track' | 'context' | 'off', options?: PlayerRepeatOptions): Promise<void>;
  /** Set Playback Volume. */
  volume(percent: number, options?: PlayerVolumeOptions): Promise<void>;
  /** Toggle Playback Shuffle. */
  shuffle(state: boolean, options?: PlayerShuffleOptions): Promise<void>;
  /** Get Recently Played Tracks. */
  recentlyPlayed(options?: PlayerRecentlyPlayedOptions): PagedRequest<PlayHistory, CursorPage<PlayHistory>>;
  /** Get the User's Queue. */
  queue(options?: CallOptions): Promise<Queue>;
  /** Add Item to Playback Queue. */
  enqueue(uri: string, options?: PlayerEnqueueOptions): Promise<void>;
}

export interface BrowseApi {
  /** Get Several Browse Categories. Business tier only. */
  categories(options?: BrowseCategoriesOptions): PagedRequest<Category>;
  /** Get Single Browse Category. Business tier only. */
  category(id: string, options?: BrowseCategoryOptions): Promise<Category>;
  /** Get Category's Playlists. Business tier only. @deprecated */
  categoryPlaylists(id: string, options?: BrowseCategoryPlaylistsOptions): PagedRequest<SimplifiedPlaylist>;
  /** Get Featured Playlists. Business tier only. @deprecated */
  featuredPlaylists(options?: BrowseFeaturedPlaylistsOptions): PagedRequest<SimplifiedPlaylist>;
  /** Get New Releases. Business tier only. */
  newReleases(options?: BrowseNewReleasesOptions): PagedRequest<SimplifiedAlbum>;
  /** Get Recommendations. Business tier only. @deprecated */
  recommendations(options?: BrowseRecommendationsOptions): Promise<Recommendations>;
  /** Get Available Genre Seeds. Business tier only. @deprecated */
  genreSeeds(options?: CallOptions): Promise<string[]>;
  /** Get Available Markets. Business tier only. */
  markets(options?: CallOptions): Promise<string[]>;
}

export interface UsersApi {
  /** Get User's Profile. Business tier only. */
  get(id: string, options?: CallOptions): Promise<PublicUser>;
  /** Get User's Playlists. Business tier only. */
  playlists(id: string, options?: UsersPlaylistsOptions): PagedRequest<SimplifiedPlaylist>;
}

export interface SpotifyApi {
  readonly albums: AlbumsApi;
  readonly artists: ArtistsApi;
  readonly tracks: TracksApi;
  readonly shows: ShowsApi;
  readonly episodes: EpisodesApi;
  readonly audiobooks: AudiobooksApi;
  readonly chapters: ChaptersApi;
  readonly library: LibraryApi;
  readonly me: MeApi;
  readonly playlists: PlaylistsApi;
  readonly player: PlayerApi;
  readonly browse: BrowseApi;
  readonly users: UsersApi;
  /** Search for Item. */
  search<T extends SearchType>(query: string, types: T | readonly T[], options?: SearchOptions): Promise<SearchResult<T>>;
  /** Page through search results of one type. */
  searchAll<T extends SearchType>(query: string, type: T, options?: SearchAllOptions): PagedRequest<SearchPages[T]>;
}
