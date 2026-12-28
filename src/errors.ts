export type SpotifyErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'server_error'
  | 'api_error'
  | 'auth_error'
  | 'reauth_required'
  | 'network_error'
  | 'timeout'
  | 'invalid_argument';

export interface SpotifyErrorInit {
  code: SpotifyErrorCode;
  status?: number;
  reason?: string;
  retryAfter?: number;
  method?: string;
  url?: string;
  body?: unknown;
  cause?: unknown;
}

const brand = Symbol.for('spotify-node-wrapper.error');

export class SpotifyError extends Error {
  readonly code: SpotifyErrorCode;
  readonly status: number | undefined;
  readonly reason: string | undefined;
  /** Seconds Spotify asked you to wait. */
  readonly retryAfter: number | undefined;
  readonly method: string | undefined;
  readonly url: string | undefined;
  readonly body: unknown;

  constructor(message: string, init: SpotifyErrorInit) {
    super(message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = 'SpotifyError';
    this.code = init.code;
    this.status = init.status;
    this.reason = init.reason;
    this.retryAfter = init.retryAfter;
    this.method = init.method;
    this.url = init.url;
    this.body = init.body;
    Object.defineProperty(this, brand, { value: true });
  }

  // Keeps instanceof working when the ESM and CommonJS builds are loaded together.
  static override [Symbol.hasInstance](value: unknown): boolean {
    return typeof value === 'object' && value !== null && brand in value;
  }
}

export const invalid = (message: string) => new SpotifyError(message, { code: 'invalid_argument' });

const byStatus: Record<number, SpotifyErrorCode> = { 400: 'bad_request', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found' };

export function apiError(status: number, body: unknown, method: string, url: string, retryAfter?: number, hint = ''): SpotifyError {
  const err = (body as { error?: { message?: string; reason?: string } } | null)?.error;
  const reason = err?.reason;
  const code = status === 429
    ? (reason === 'QUOTA_EXCEEDED' ? 'quota_exceeded' : 'rate_limited')
    : byStatus[status] ?? (status >= 500 ? 'server_error' : 'api_error');
  const detail = err?.message || (typeof body === 'string' && body.slice(0, 200)) || 'Request failed';
  return new SpotifyError(`Spotify ${status} on ${method} ${new URL(url).pathname}: ${detail}${hint}`, { code, status, reason, retryAfter, method, url, body });
}
