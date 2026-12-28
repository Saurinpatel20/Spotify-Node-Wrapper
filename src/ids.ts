import { invalid } from './errors.js';

export type SpotifyType = 'album' | 'artist' | 'audiobook' | 'chapter' | 'episode' | 'playlist' | 'show' | 'track' | 'user';

export interface SpotifyRef { type: SpotifyType; id: string }

const types = new Set<string>(['album', 'artist', 'audiobook', 'chapter', 'episode', 'playlist', 'show', 'track', 'user']);
const bare = /^[A-Za-z0-9]+$/;

export function parseSpotifyRef(input: string): SpotifyRef | null {
  if (typeof input !== 'string') return null;
  let parts: string[];
  if (input.startsWith('spotify:')) parts = input.split(':').slice(1);
  else if (input.startsWith('https://open.spotify.com/')) {
    try {
      parts = new URL(input).pathname.split('/').filter(Boolean).map(decodeURIComponent);
    } catch { return null; }
    if (parts[0]?.startsWith('intl-')) parts.shift();
    if (parts[0] === 'embed') parts.shift();
  } else return null;
  if (parts[0] === 'user' && parts[2] === 'playlist') parts = parts.slice(2);
  const [type, id] = parts;
  if (parts.length !== 2 || !type || !id || !types.has(type)) return null;
  if (type !== 'user' && !bare.test(id)) return null;
  return { type: type as SpotifyType, id };
}

// Audiobooks and chapters are also addressable as shows and episodes.
const alias: Partial<Record<SpotifyType, SpotifyType>> = { audiobook: 'show', chapter: 'episode' };
const matches = (actual: SpotifyType, expected: SpotifyType) => actual === expected || alias[expected] === actual;

export function toId(input: string, type?: SpotifyType): string {
  if (typeof input === 'string' && (bare.test(input) || (type === 'user' && input && !input.includes(':') && input !== '.' && input !== '..'))) return input;
  const ref = parseSpotifyRef(input);
  if (!ref) throw invalid(`Not a valid Spotify ${type ?? ''} ID, URI or URL: ${JSON.stringify(input)}`.replace('  ', ' '));
  if (type && !matches(ref.type, type)) throw invalid(`Expected a Spotify ${type} but got ${ref.type}: ${input}`);
  return ref.id;
}

export function toUri(input: string, type?: SpotifyType): string {
  if (typeof input === 'string' && input.startsWith('spotify:local:')) return input;
  if (type && typeof input === 'string' && bare.test(input)) return `spotify:${type}:${input}`;
  const ref = parseSpotifyRef(input);
  if (!ref) throw invalid(`Expected a Spotify URI or open.spotify.com URL${type ? ` or ${type} ID` : ''}: ${JSON.stringify(input)}`);
  return `spotify:${ref.type}:${ref.id}`;
}

export const toUrl = (input: string, type?: SpotifyType) => {
  const [, t, id] = toUri(input, type).split(':');
  return `https://open.spotify.com/${t}/${encodeURIComponent(id!)}`;
};
