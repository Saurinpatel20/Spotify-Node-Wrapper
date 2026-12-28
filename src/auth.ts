import { SpotifyError, invalid } from './errors.js';
import type { Scope } from './generated/models.js';
import type { TokenStore } from './store.js';
import { base64, base64url, defaultFetch, env, parseJson, randomString, retryAfterSeconds, send, sleep, type FetchLike, type MaybePromise } from './util.js';

export interface Token {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  /** Epoch milliseconds. */
  expires_at: number;
  refresh_token?: string;
  scope?: string;
}

export interface TokenSource {
  getAccessToken(): MaybePromise<string>;
  /** Called after a 401. Return true to retry once with a fresh token. */
  invalidate?(rejected: string): MaybePromise<boolean>;
}

export interface AuthOptions {
  clientId?: string;
  clientSecret?: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  tokenUrl?: string;
}

export type Scopes = readonly (Scope | (string & {}))[] | string;

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';

function credentials(o: AuthOptions) {
  const clientId = o.clientId ?? env('SPOTIFY_CLIENT_ID');
  if (!clientId) throw invalid('Missing Spotify clientId. Pass it or set SPOTIFY_CLIENT_ID.');
  return { clientId, clientSecret: o.clientSecret ?? env('SPOTIFY_CLIENT_SECRET') };
}

function requireRedirect(uri?: string) {
  const r = uri ?? env('SPOTIFY_REDIRECT_URI');
  if (!r) throw invalid('Missing redirectUri. Pass it or set SPOTIFY_REDIRECT_URI.');
  return r;
}

async function requestToken(o: AuthOptions, params: Record<string, string>, retryable: boolean): Promise<Token> {
  const { clientId, clientSecret } = credentials(o);
  const url = o.tokenUrl ?? TOKEN_URL;
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
  const form = new URLSearchParams(params);
  if (clientSecret) headers.authorization = `Basic ${base64(new TextEncoder().encode(`${clientId}:${clientSecret}`))}`;
  else form.set('client_id', clientId);

  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    const canRetry = attempt < 2;
    let res;
    try {
      res = await send(o.fetch ?? defaultFetch, url, { method: 'POST', headers, body: form.toString() }, o.timeoutMs ?? 15000);
    } catch (e) {
      if (!retryable || !canRetry) throw e;
      await sleep(300 * 2 ** attempt);
      continue;
    }
    const retryAfter = retryAfterSeconds(res.headers);
    if (canRetry && ((res.status === 429 && (retryAfter ?? 0) <= 10) || (retryable && res.status >= 500))) {
      await sleep(retryAfter !== undefined ? retryAfter * 1000 : 300 * 2 ** attempt);
      continue;
    }
    const body = parseJson(res.text) as (Partial<Token> & { error?: string; error_description?: string }) | string | null;
    const data = typeof body === 'object' && body ? body : {};
    if (res.status >= 400 || !data.access_token) {
      const expired = data.error === 'invalid_grant' && params.grant_type === 'refresh_token';
      throw new SpotifyError(`Spotify token request failed (${res.status}): ${data.error_description ?? data.error ?? 'no access token returned'}`, {
        code: expired ? 'reauth_required' : res.status === 429 ? 'rate_limited' : 'auth_error',
        status: res.status, reason: data.error, retryAfter, method: 'POST', url, body,
      });
    }
    return { ...(data as Token), expires_at: started + (data.expires_in ?? 3600) * 1000 };
  }
}

export async function getClientCredentialsToken(options: AuthOptions = {}): Promise<Token> {
  if (!credentials(options).clientSecret) throw invalid('The client credentials flow needs a clientSecret. Pass it or set SPOTIFY_CLIENT_SECRET.');
  return requestToken(options, { grant_type: 'client_credentials' }, true);
}

export async function exchangeCode(options: AuthOptions & { code: string; redirectUri?: string; codeVerifier?: string }): Promise<Token> {
  const params: Record<string, string> = { grant_type: 'authorization_code', code: options.code, redirect_uri: requireRedirect(options.redirectUri) };
  if (options.codeVerifier) params.code_verifier = options.codeVerifier;
  return requestToken(options, params, false);
}

export async function refreshToken(options: AuthOptions & { refreshToken: string }): Promise<Token> {
  const token = await requestToken(options, { grant_type: 'refresh_token', refresh_token: options.refreshToken }, true);
  return { ...token, refresh_token: token.refresh_token ?? options.refreshToken };
}

export async function createPkce(): Promise<{ codeVerifier: string; codeChallenge: string }> {
  const codeVerifier = randomString(64);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  return { codeVerifier, codeChallenge: base64url(new Uint8Array(digest)) };
}

export interface AuthorizeOptions {
  clientId?: string;
  redirectUri?: string;
  scopes?: Scopes;
  state?: string;
  codeChallenge?: string;
  showDialog?: boolean;
}

export function authorizeUrl(options: AuthorizeOptions = {}): string {
  const q = new URLSearchParams({ client_id: credentials(options).clientId, response_type: 'code', redirect_uri: requireRedirect(options.redirectUri) });
  const scope = typeof options.scopes === 'string' ? options.scopes : options.scopes?.join(' ');
  if (scope) q.set('scope', scope);
  if (options.state) q.set('state', options.state);
  if (options.codeChallenge) {
    q.set('code_challenge_method', 'S256');
    q.set('code_challenge', options.codeChallenge);
  }
  if (options.showDialog) q.set('show_dialog', 'true');
  return `${AUTHORIZE_URL}?${q}`;
}

export interface AuthorizationRequest { url: string; state: string; codeVerifier: string }

export async function createAuthorizationRequest(options: Omit<AuthorizeOptions, 'state' | 'codeChallenge'> = {}): Promise<AuthorizationRequest> {
  const { codeVerifier, codeChallenge } = await createPkce();
  const state = randomString(16);
  return { url: authorizeUrl({ ...options, state, codeChallenge }), state, codeVerifier };
}

export async function completeAuthorization(callbackUrl: string | URL, pending: Pick<AuthorizationRequest, 'state' | 'codeVerifier'>, options: AuthOptions & { redirectUri?: string } = {}): Promise<Token> {
  const q = new URL(callbackUrl).searchParams;
  if (!pending.state || q.get('state') !== pending.state) throw new SpotifyError('OAuth state mismatch', { code: 'auth_error', reason: 'state_mismatch' });
  const error = q.get('error');
  if (error) throw new SpotifyError(`Spotify authorization failed: ${error}`, { code: 'auth_error', reason: error });
  const code = q.get('code');
  if (!code) throw new SpotifyError('OAuth callback has no code', { code: 'auth_error', reason: 'missing_code' });
  return exchangeCode({ ...options, code, codeVerifier: pending.codeVerifier });
}

export interface TokenManagerOptions extends AuthOptions {
  token?: Token;
  refreshToken?: string;
  store?: TokenStore;
  /** Never fall back to an app-only token when no user token is available. */
  requireUser?: boolean;
  refreshMarginMs?: number;
  onToken?: (token: Token) => MaybePromise<void>;
}

export class TokenManager implements TokenSource {
  private current: Token | undefined;
  private pending: Promise<Token> | undefined;
  private readonly configured: string | undefined;
  private refresh: string | undefined;
  private saved = false;
  private revoked = false;
  private unsaved = false;
  private readonly margin: number;
  private userSession: boolean;

  constructor(private readonly options: TokenManagerOptions = {}) {
    this.current = options.token;
    // The environment's token may belong to a different user than an explicit token or store.
    const fallback = options.token || options.store ? undefined : env('SPOTIFY_REFRESH_TOKEN');
    this.configured = this.refresh = options.token?.refresh_token ?? options.refreshToken ?? fallback;
    this.margin = options.refreshMarginMs ?? 60000;
    this.userSession = !!(options.token || options.requireUser);
  }

  private fresh(t: Token | null | undefined): t is Token {
    return !!t && t.expires_at - this.margin > Date.now();
  }

  getAccessToken(): MaybePromise<string> {
    if (!this.unsaved && this.fresh(this.current)) return this.current.access_token;
    return this.getToken().then((t) => t.access_token);
  }

  getToken(): Promise<Token> {
    if (!this.unsaved && this.fresh(this.current)) return Promise.resolve(this.current);
    return (this.pending ??= this.renew().finally(() => { this.pending = undefined; }));
  }

  private get hasSecret() { return !!(this.options.clientSecret ?? env('SPOTIFY_CLIENT_SECRET')); }

  private get canRenew() { return !!this.refresh || (!this.userSession && this.hasSecret); }

  invalidate(rejected?: string): boolean {
    if (!this.canRenew && !this.options.store) return false;
    if (this.current && (rejected === undefined || this.current.access_token === rejected)) this.current = { ...this.current, expires_at: 0 };
    return true;
  }

  private async renew(): Promise<Token> {
    const { store, onToken } = this.options;
    if (this.unsaved && this.current) {
      await this.persist(this.current);
      if (this.fresh(this.current)) return this.current;
    }
    if (store) {
      const stored = await store.get();
      // An emptied store means the user signed out, so their refresh token must not be used or saved again.
      if (!stored && this.saved) { this.current = undefined; this.refresh = this.configured; }
      this.saved = !!stored;
      if (stored && stored.access_token !== this.current?.access_token) {
        this.revoked = false;
        if (stored.refresh_token) { this.refresh = stored.refresh_token; this.userSession = true; }
        if (this.fresh(stored)) return (this.current = stored);
      }
    }
    if (this.revoked) throw new SpotifyError('The refresh token expired or was revoked. The user must sign in again.', { code: 'reauth_required', reason: 'invalid_grant' });
    if (!this.canRenew && (store || this.userSession)) {
      throw new SpotifyError('No renewable Spotify token. The user must sign in.', { code: 'reauth_required' });
    }

    let token: Token;
    try {
      token = this.refresh ? await refreshToken({ ...this.options, refreshToken: this.refresh }) : await getClientCredentialsToken(this.options);
    } catch (e) {
      if (!(e instanceof SpotifyError) || e.code !== 'reauth_required') throw e;
      // Another process sharing the store may have rotated the refresh token first.
      const stored = await store?.get();
      if (stored?.refresh_token && stored.refresh_token !== this.refresh) {
        const rotated = (this.refresh = stored.refresh_token);
        if (this.fresh(stored)) return (this.current = stored);
        token = await refreshToken({ ...this.options, refreshToken: rotated });
      } else {
        this.revoked = true;
        this.current = undefined;
        await store?.delete();
        throw e;
      }
    }
    if (token.refresh_token) this.refresh = token.refresh_token;
    this.current = token;
    this.unsaved = !!(store || onToken);
    await this.persist(token);
    return token;
  }

  private async persist(token: Token) {
    if (this.options.store) { await this.options.store.set(token); this.saved = true; }
    await this.options.onToken?.(token);
    this.unsaved = false;
  }
}
