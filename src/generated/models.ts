export interface Page<T> {
  href: string;
  limit: number;
  next: string | null;
  offset: number;
  previous: string | null;
  total: number;
  items: T[];
}

export interface CursorPage<T> {
  href: string;
  limit: number;
  next: string | null;
  cursors: Cursor | null;
  total?: number;
  items: T[];
}

export interface LinkedTrack {
  external_urls: ExternalUrl;
  href: string;
  id: string;
  type: string;
  uri: string;
}

export interface TrackRestriction {
  reason?: string;
}

export interface AlbumRestriction {
  reason?: 'market' | 'product' | 'explicit' | 'age_verification_required' | 'payment_required';
}

export interface EpisodeRestriction {
  reason?: string;
}

export interface ChapterRestriction {
  reason?: string;
}

export interface Artist {
  external_urls: ExternalUrl;
  /** Business tier only. */
  followers?: Followers;
  /** @deprecated */
  genres?: string[];
  href: string;
  id: string;
  images: Image[];
  name: string;
  /** Business tier only. */
  popularity?: number;
  type: 'artist';
  uri: string;
}

export interface SimplifiedArtist {
  external_urls: ExternalUrl;
  href: string;
  id: string;
  name: string;
  type: 'artist';
  uri: string;
}

export interface PlayHistory {
  track: Track;
  played_at: string;
  context: Context | null;
}

export interface LocalArtist {
  external_urls: ExternalUrl;
  href: string | null;
  id: string | null;
  name: string | null;
  type: 'artist';
  uri: string | null;
}

export interface LocalAlbum {
  album_type: string | null;
  artists: LocalArtist[];
  available_markets?: string[];
  external_urls: ExternalUrl;
  href: string | null;
  id: string | null;
  name: string | null;
  images: Image[];
  release_date: string | null;
  release_date_precision: string | null;
  type: 'album';
  uri: string | null;
}

export interface LocalTrack {
  album?: LocalAlbum;
  artists?: LocalArtist[];
  available_markets?: string[];
  disc_number?: number;
  duration_ms?: number | null;
  explicit?: boolean;
  external_ids?: ExternalId;
  external_urls?: ExternalUrl;
  href?: string | null;
  id?: string | null;
  name?: string | null;
  is_local: true;
  /** Business tier only. */
  popularity?: number;
  /** Business tier only. */
  preview_url?: string | null;
  track_number?: number;
  type: 'track';
  uri?: string;
}

export interface PlaylistItem {
  primary_color?: string | null;
  video_thumbnail?: { url: string | null };
  added_at: string | null;
  added_by: PlaylistUser | null;
  is_local: boolean;
  item: Track | LocalTrack | Episode | null;
  /** @deprecated */
  track?: Track | LocalTrack | Episode | null;
}

export interface Queue {
  currently_playing: Track | Episode | null;
  queue: (Track | Episode)[];
}

export interface PlaybackState {
  context: Context | null;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: Track | Episode | null;
  currently_playing_type: 'track' | 'episode' | 'ad' | 'unknown';
  actions?: { disallows: DisallowedActions };
  device: Device;
  repeat_state: 'off' | 'track' | 'context';
  shuffle_state: boolean;
  smart_shuffle?: boolean;
}

export interface CurrentlyPlaying {
  context: Context | null;
  timestamp: number;
  progress_ms: number | null;
  is_playing: boolean;
  item: Track | Episode | null;
  currently_playing_type: 'track' | 'episode' | 'ad' | 'unknown';
  actions?: { disallows: DisallowedActions };
}

export interface DisallowedActions {
  interrupting_playback?: boolean;
  pausing?: boolean;
  resuming?: boolean;
  seeking?: boolean;
  skipping_next?: boolean;
  skipping_prev?: boolean;
  toggling_repeat_context?: boolean;
  toggling_shuffle?: boolean;
  toggling_repeat_track?: boolean;
  transferring_playback?: boolean;
}

export interface PrivateUser {
  account_id?: string;
  /** Business tier only. */
  country?: string;
  display_name: string | null;
  /** Business tier only. */
  email?: string;
  /** Business tier only. */
  explicit_content?: ExplicitContentSettings;
  external_urls: ExternalUrl;
  /** Business tier only. */
  followers?: Followers;
  href: string;
  id: string;
  images?: Image[] | null;
  /** Business tier only. */
  product?: string;
  type: 'user';
  uri: string;
}

export interface PublicUser {
  display_name: string | null;
  external_urls: ExternalUrl;
  /** @deprecated */
  followers?: Followers;
  href: string;
  id: string;
  images?: Image[] | null;
  type: 'user';
  uri: string;
}

export interface AudioAnalysis {
  meta: { analyzer_version: string; platform: string; detailed_status: string; status_code: number; timestamp: number; analysis_time: number; input_process: string };
  track: { num_samples: number; duration: number; sample_md5: string; offset_seconds: number; window_seconds: number; analysis_sample_rate: number; analysis_channels: number; end_of_fade_in: number; start_of_fade_out: number; loudness: Loudness; tempo: Tempo; tempo_confidence: number; time_signature: TimeSignature; time_signature_confidence: number; key: Key; key_confidence: number; mode: Mode; mode_confidence: number; codestring: string; code_version: number; echoprintstring: string; echoprint_version: number; synchstring: string; synch_version: number; rhythmstring: string; rhythm_version: number };
  bars: TimeInterval[];
  beats: TimeInterval[];
  sections: Section[];
  segments: Segment[];
  tatums: TimeInterval[];
}

export interface TimeInterval {
  start: number;
  duration: number;
  confidence: number;
}

export interface Section {
  start: number;
  duration: number;
  confidence: number;
  loudness: number;
  tempo: number;
  tempo_confidence: number;
  key: number;
  key_confidence: number;
  mode: -1 | 0 | 1;
  mode_confidence: number;
  time_signature: TimeSignature;
  time_signature_confidence: number;
}

export interface Segment {
  start: number;
  duration: number;
  confidence: number;
  loudness_start: number;
  loudness_max: number;
  loudness_max_time: number;
  loudness_end: number;
  pitches: number[];
  timbre: number[];
}

export type TimeSignature = number;

export type Tempo = number;

export type Loudness = number;

export type Key = number;

export type Mode = number;

export interface AudioFeatures {
  acousticness: number;
  analysis_url: string;
  danceability: number;
  duration_ms: number;
  energy: number;
  id: string;
  instrumentalness: number;
  key: Key;
  liveness: number;
  loudness: Loudness;
  mode: Mode;
  speechiness: number;
  tempo: Tempo;
  time_signature: TimeSignature;
  track_href: string;
  type: 'audio_features';
  uri: string;
  valence: number;
}

export interface SimplifiedTrack {
  artists: SimplifiedArtist[];
  available_markets?: string[];
  disc_number: number;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  is_playable?: boolean;
  /** Business tier only. */
  linked_from?: LinkedTrack;
  restrictions?: TrackRestriction;
  name: string;
  /** @deprecated */
  preview_url?: string | null;
  track_number: number;
  type: 'track';
  uri: string;
  is_local: boolean;
}

export interface Device {
  id: string | null;
  is_active: boolean;
  is_private_session: boolean;
  is_restricted: boolean;
  name: string;
  type: string;
  volume_percent: number | null;
  supports_volume?: boolean;
}

export interface Cursor {
  after?: string | null;
  before?: string | null;
}

export interface FeaturedPlaylists {
  message: string;
  playlists: Page<SimplifiedPlaylist>;
}

export interface Recommendations {
  seeds: RecommendationSeed[];
  tracks: Track[];
}

export interface RecommendationSeed {
  afterFilteringSize: number;
  afterRelinkingSize: number;
  href: string;
  id: string;
  initialPoolSize: number;
  type: string;
}

export interface SavedAlbum {
  added_at: string;
  album: Album;
}

export interface SavedTrack {
  added_at: string;
  track: Track;
}

export interface SavedEpisode {
  added_at: string;
  episode: Episode;
}

export interface SavedShow {
  added_at: string;
  show: SimplifiedShow;
}

export interface Playlist {
  followers: Followers;
  primary_color?: string | null;
  collaborative: boolean;
  description: string | null;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[] | null;
  name: string;
  owner: PlaylistOwner;
  public: boolean | null;
  snapshot_id: string;
  items?: Page<PlaylistItem>;
  /** @deprecated */
  tracks?: Page<PlaylistItem>;
  type: 'playlist';
  uri: string;
}

export interface SimplifiedPlaylist {
  primary_color?: string | null;
  collaborative: boolean;
  description: string | null;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[] | null;
  name: string;
  owner: PlaylistOwner;
  public: boolean | null;
  snapshot_id: string;
  items?: PlaylistItemsRef;
  /** @deprecated */
  tracks?: PlaylistItemsRef;
  type: 'playlist';
  uri: string;
}

export interface PlaylistItemsRef {
  href: string;
  total: number;
}

export interface PlaylistUser {
  external_urls: ExternalUrl;
  href: string;
  id: string;
  type: 'user';
  uri: string;
}

export interface PlaylistOwner {
  external_urls: ExternalUrl;
  href: string;
  id: string;
  type: 'user';
  uri: string;
  display_name: string | null;
}

export interface Category {
  href: string;
  icons: Image[];
  id: string;
  name: string;
}

export interface Track {
  album: SimplifiedAlbum;
  artists: SimplifiedArtist[];
  available_markets?: string[];
  disc_number: number;
  duration_ms: number;
  explicit: boolean;
  /** @deprecated */
  external_ids?: ExternalId;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  is_playable?: boolean;
  /** Business tier only. */
  linked_from?: LinkedTrack;
  restrictions?: TrackRestriction;
  name: string;
  /** Business tier only. */
  popularity?: number;
  /** @deprecated */
  preview_url?: string | null;
  track_number: number;
  type: 'track';
  uri: string;
  is_local: boolean;
}

export interface Episode {
  /** @deprecated */
  audio_preview_url?: string | null;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  is_playable?: boolean;
  /** @deprecated */
  language?: string;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  resume_point?: ResumePoint;
  uri: string;
  restrictions?: EpisodeRestriction;
  type: 'episode';
  show: SimplifiedShow;
}

export interface SimplifiedEpisode {
  /** @deprecated */
  audio_preview_url?: string | null;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  is_playable?: boolean;
  /** @deprecated */
  language?: string;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  resume_point?: ResumePoint;
  uri: string;
  restrictions?: EpisodeRestriction;
  type: 'episode';
}

export interface ShowEpisodeItem {
  /** @deprecated */
  audio_preview_url?: string | null;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  is_playable?: boolean;
  /** @deprecated */
  language?: string;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  resume_point?: ResumePoint;
  uri: string;
  restrictions?: EpisodeRestriction;
  type: 'episode' | 'chapter';
}

export interface ResumePoint {
  fully_played: boolean;
  resume_position_ms: number;
}

export interface Show {
  available_markets?: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  languages: string[];
  media_type: string;
  name: string;
  publisher: string;
  type: 'show';
  uri: string;
  total_episodes: number;
  episodes: Page<SimplifiedEpisode>;
}

export interface SimplifiedShow {
  available_markets?: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_externally_hosted: boolean;
  languages: string[];
  media_type: string;
  name: string;
  publisher: string;
  type: 'show';
  uri: string;
  total_episodes: number;
}

export interface Audiobook {
  authors: Author[];
  available_markets?: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  edition?: string;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  languages: string[];
  media_type: string;
  name: string;
  narrators: Narrator[];
  publisher: string;
  type: 'audiobook';
  uri: string;
  total_chapters: number;
  chapters: Page<SimplifiedChapter>;
}

export interface SimplifiedAudiobook {
  authors: Author[];
  available_markets?: string[];
  copyrights: Copyright[];
  description: string;
  html_description: string;
  edition?: string;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  languages: string[];
  media_type: string;
  name: string;
  narrators: Narrator[];
  publisher: string;
  type: 'audiobook';
  uri: string;
  total_chapters: number;
}

export interface SimplifiedAlbum {
  album_type: 'album' | 'single' | 'compilation';
  total_tracks: number;
  available_markets?: string[];
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  restrictions?: AlbumRestriction;
  type: 'album';
  uri: string;
  artists: SimplifiedArtist[];
}

export interface ArtistDiscographyAlbum {
  album_type: 'album' | 'single' | 'compilation';
  total_tracks: number;
  available_markets?: string[];
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  restrictions?: AlbumRestriction;
  type: 'album';
  uri: string;
  artists: SimplifiedArtist[];
  album_group: 'album' | 'single' | 'compilation' | 'appears_on';
}

export interface Chapter {
  /** @deprecated */
  audio_preview_url?: string | null;
  available_markets?: string[];
  chapter_number: number;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_playable?: boolean;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  resume_point?: ResumePoint;
  type: 'chapter';
  uri: string;
  restrictions?: ChapterRestriction;
  audiobook: SimplifiedAudiobook;
}

export interface SimplifiedChapter {
  /** @deprecated */
  audio_preview_url?: string | null;
  available_markets?: string[];
  chapter_number: number;
  description: string;
  html_description: string;
  duration_ms: number;
  explicit: boolean;
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  is_playable?: boolean;
  languages: string[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  resume_point?: ResumePoint;
  type: 'chapter';
  uri: string;
  restrictions?: ChapterRestriction;
}

export interface Album {
  album_type: 'album' | 'single' | 'compilation';
  total_tracks: number;
  available_markets?: string[];
  external_urls: ExternalUrl;
  href: string;
  id: string;
  images: Image[];
  name: string;
  release_date: string;
  release_date_precision: 'year' | 'month' | 'day';
  restrictions?: AlbumRestriction;
  type: 'album';
  uri: string;
  artists: SimplifiedArtist[];
  tracks: Page<SimplifiedTrack>;
  copyrights: Copyright[];
  /** @deprecated */
  external_ids?: ExternalId;
  /** @deprecated */
  genres?: string[];
  label: string;
  /** Business tier only. */
  popularity?: number;
}

export interface Context {
  type: string;
  href: string;
  external_urls: ExternalUrl;
  uri: string;
}

export interface Copyright {
  text: string;
  type: 'C' | 'P';
}

export interface Author {
  name: string;
}

export interface Narrator {
  name: string;
}

export interface ExternalId {
  isrc?: string;
  ean?: string;
  upc?: string;
}

export interface ExternalUrl {
  spotify: string;
}

export interface Followers {
  href?: string | null;
  total: number;
}

export interface Image {
  url: string;
  height: number | null;
  width: number | null;
}

export interface ExplicitContentSettings {
  filter_enabled: boolean;
  filter_locked: boolean;
}

export interface SearchPages {
  track: Track;
  artist: Artist;
  album: SimplifiedAlbum;
  playlist: SimplifiedPlaylist;
  show: SimplifiedShow;
  episode: SimplifiedEpisode;
  audiobook: SimplifiedAudiobook;
}

export type SearchType = keyof SearchPages;

export type BestMatch = Track | Artist | Album | SimplifiedPlaylist | SimplifiedShow | SimplifiedEpisode | SimplifiedAudiobook;

export type SearchResult<T extends SearchType = SearchType> = { [K in T as `${K}s`]: Page<SearchPages[K]> } & { best_match?: { items: BestMatch[] } };

export interface Snapshot {
  snapshot_id: string;
}

export type Scope =
  | 'app-remote-control'
  | 'playlist-modify-private'
  | 'playlist-modify-public'
  | 'playlist-read-collaborative'
  | 'playlist-read-private'
  | 'streaming'
  | 'ugc-image-upload'
  | 'user-follow-modify'
  | 'user-follow-read'
  | 'user-library-modify'
  | 'user-library-read'
  | 'user-modify-playback-state'
  | 'user-read-currently-playing'
  | 'user-read-email'
  | 'user-read-playback-position'
  | 'user-read-playback-state'
  | 'user-read-private'
  | 'user-read-recently-played'
  | 'user-top-read';
