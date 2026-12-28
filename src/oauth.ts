import { completeAuthorization, createAuthorizationRequest, TokenManager, type Scopes, type Token } from './auth.js';
import { SpotifyClient, type SpotifyClientOptions } from './client.js';
import { invalid, SpotifyError } from './errors.js';
import type { Store, TokenStore } from './store.js';
import { base64url, env, fromBase64url, randomString, type FetchLike } from './util.js';

export interface OAuthOptions {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  /** At least 32 characters. Encrypts cookies and stored sessions. */
  secret?: string;
  scopes?: Scopes;
  /** Keep sessions server-side. Without it, tokens live in an encrypted cookie. */
  store?: Store;
  sessionMaxAge?: number;
  afterLogin?: string;
  afterLogout?: string;
  cookieName?: string;
  client?: Omit<SpotifyClientOptions, 'auth' | 'token' | 'tokenStore' | 'refreshToken' | 'refreshMarginMs' | 'onToken' | 'requireUser' | 'clientId' | 'clientSecret'>;
  fetch?: FetchLike;
  onLogin?: (token: Token, request: Request) => void | Response | Promise<void | Response>;
  onError?: (error: SpotifyError, request: Request) => Response | Promise<Response>;
}

export type RequestLike = Request | Headers | { headers: Headers | Record<string, string | string[] | undefined> };

export interface Session {
  client: SpotifyClient;
  /** Set-Cookie values produced by a token refresh in cookie mode. */
  cookies(): string[];
}

export interface NodeRequest { method?: string; url?: string; originalUrl?: string; headers: Record<string, string | string[] | undefined> }
export interface NodeResponse {
  statusCode: number;
  setHeader(name: string, value: string | string[]): unknown;
  getHeader?(name: string): number | string | string[] | undefined;
  end(body?: string): unknown;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function readCookie(req: RequestLike, name: string): string | undefined {
  const h = ('headers' in req && req.headers ? req.headers : req) as Headers | Record<string, string | string[] | undefined>;
  const raw = typeof (h as Headers).get === 'function' ? (h as Headers).get('cookie') : [(h as Record<string, unknown>).cookie].flat().join('; ');
  for (const part of (raw ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

export function createOAuth(options: OAuthOptions = {}) {
  const clientId = options.clientId ?? env('SPOTIFY_CLIENT_ID');
  const clientSecret = options.clientSecret ?? env('SPOTIFY_CLIENT_SECRET');
  const redirectUri = options.redirectUri ?? env('SPOTIFY_REDIRECT_URI');
  const secret = options.secret ?? env('SPOTIFY_SESSION_SECRET');
  if (!clientId || !redirectUri) throw invalid('createOAuth needs clientId and redirectUri.');
  if (!secret || secret.length < 32) throw invalid('createOAuth needs a secret of at least 32 characters (or SPOTIFY_SESSION_SECRET).');

  const callbackUrl = new URL(redirectUri);
  const secure = callbackUrl.protocol === 'https:';
  const name = options.cookieName ?? 'spotify_session';
  const flowName = `${name}_flow`;
  const maxAge = options.sessionMaxAge ?? 30 * 86400;
  const auth = { clientId, clientSecret, redirectUri, fetch: options.fetch ?? options.client?.fetch, tokenUrl: options.client?.tokenUrl, timeoutMs: options.client?.timeoutMs };
  const store = options.store;
  const managers = new Map<string, TokenManager>();

  let keyPromise: Promise<CryptoKey> | undefined;
  const key = () => (keyPromise ??= (async () => {
    const material = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('spotify-node-wrapper'), info: enc.encode(name) }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  })());

  async function seal(purpose: string, data: unknown, ttl: number) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = enc.encode(JSON.stringify({ exp: Date.now() + ttl * 1000, data }));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(purpose) }, await key(), body));
    return `${base64url(iv)}.${base64url(ct)}`;
  }

  async function unseal<T>(purpose: string, value: string | null | undefined): Promise<{ exp: number; data: T } | null> {
    if (!value) return null;
    try {
      const [iv, ct] = value.split('.');
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64url(iv!), additionalData: enc.encode(purpose) }, await key(), fromBase64url(ct!));
      const parsed = JSON.parse(dec.decode(plain)) as { exp: number; data: T };
      return parsed.exp > Date.now() ? parsed : null;
    } catch { return null; }
  }

  const cookie = (n: string, value: string, age: number) => `${n}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(age))}${secure ? '; Secure' : ''}`;
  const redirect = (to: string, cookies: string[]) => {
    const headers = new Headers({ location: to, 'cache-control': 'no-store' });
    for (const c of cookies) headers.append('set-cookie', c);
    return new Response(null, { status: 302, headers });
  };

  function safeReturn(to: string | null): string {
    const fallback = options.afterLogin ?? '/';
    if (!to?.startsWith('/') || !URL.canParse(to, callbackUrl)) return fallback;
    const u = new URL(to, callbackUrl);
    // Dot segments can normalize into a protocol-relative path such as //evil.example.
    return u.origin === callbackUrl.origin && !u.pathname.startsWith('//') ? u.pathname + u.search + u.hash : fallback;
  }

  const stored = (id: string): TokenStore => {
    const k = `spotify:session:${id}`;
    return {
      get: async () => (await unseal<Token>(k, await store!.get(k)))?.data,
      set: async (t) => store!.set(k, await seal(k, t, maxAge), maxAge * 1000),
      delete: () => store!.delete(k),
    };
  };

  async function login(request: Request): Promise<Response> {
    const { url, state, codeVerifier } = await createAuthorizationRequest({ clientId, redirectUri, scopes: options.scopes });
    const returnTo = safeReturn(new URL(request.url).searchParams.get('returnTo'));
    return redirect(url, [cookie(flowName, await seal('flow', { state, codeVerifier, returnTo }, 600), 600)]);
  }

  async function callback(request: Request): Promise<Response> {
    const clear = cookie(flowName, '', 0);
    let token: Token;
    let returnTo: string;
    try {
      const flow = await unseal<{ state: string; codeVerifier: string; returnTo: string }>('flow', readCookie(request, flowName));
      if (!flow) throw new SpotifyError('The sign-in attempt expired. Please try again.', { code: 'auth_error', reason: 'flow_expired' });
      returnTo = flow.data.returnTo;
      token = await completeAuthorization(request.url, flow.data, auth);
    } catch (e) {
      if (!(e instanceof SpotifyError)) throw e;
      const res = options.onError ? await options.onError(e, request) : new Response(e.message, { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return withCookies(res, [clear]);
    }
    let value: string;
    if (store) {
      const previous = readCookie(request, name);
      if (previous) await drop(previous);
      value = randomString(32);
      await stored(value).set(token);
    } else value = await seal('session', token, maxAge);
    const custom = await options.onLogin?.(token, request);
    const cookies = [clear, cookie(name, value, maxAge)];
    return custom ? withCookies(custom, cookies) : redirect(returnTo, cookies);
  }

  async function drop(id: string) {
    managers.delete(id);
    await stored(id).delete();
  }

  async function logout(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    const origin = request.headers.get('origin');
    if (origin && origin !== callbackUrl.origin) return new Response('Forbidden', { status: 403 });
    const id = readCookie(request, name);
    if (store && id) await drop(id);
    return redirect(options.afterLogout ?? '/', [cookie(name, '', 0)]);
  }

  async function session(request: RequestLike): Promise<Session | null> {
    const value = readCookie(request, name);
    if (!value) return null;
    const cookies: string[] = [];
    let manager: TokenManager;
    if (store) {
      const tokens = stored(value);
      if (!(await tokens.get())) { managers.delete(value); return null; }
      // Reusing one manager per session keeps concurrent requests from refreshing twice.
      manager = managers.get(value) ?? new TokenManager({ ...auth, store: tokens, requireUser: true });
      managers.delete(value);
      managers.set(value, manager);
      if (managers.size > 1000) managers.delete(managers.keys().next().value!);
    } else {
      const opened = await unseal<Token>('session', value);
      if (!opened) return null;
      manager = new TokenManager({
        ...auth, token: opened.data, requireUser: true, refreshMarginMs: 300000,
        onToken: async (t) => {
          const left = (opened.exp - Date.now()) / 1000;
          cookies.splice(0, cookies.length, cookie(name, await seal('session', t, left), left));
        },
      });
    }
    try { await manager.getAccessToken(); } catch (e) {
      if (e instanceof SpotifyError && e.code === 'reauth_required') { managers.delete(value); return null; }
      throw e;
    }
    const cache = options.client?.cache;
    const client = new SpotifyClient({
      fetch: auth.fetch, ...options.client, auth: manager,
      ...(cache && typeof cache === 'object' && cache.store && { cache: { ...cache, namespace: `${cache.namespace ?? ''}:${await fingerprint(value)}` } }),
    });
    return { client, cookies: () => [...cookies] };
  }

  async function handle(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/\/$/, '');
    if (path === callbackUrl.pathname.replace(/\/$/, '')) return callback(request);
    if (path.endsWith('/login')) return login(request);
    if (path.endsWith('/logout')) return logout(request);
    return new Response('Not found', { status: 404 });
  }

  async function express(req: NodeRequest, res: NodeResponse, next?: (err?: unknown) => void): Promise<void> {
    try {
      const headers = new Headers();
      for (const h of ['cookie', 'origin']) { const v = req.headers[h]; if (typeof v === 'string') headers.set(h, v); }
      const out = await handle(new Request(callbackUrl.origin + (req.originalUrl ?? req.url ?? '/'), { method: req.method, headers }));
      if (out.status === 404 && next) return next();
      res.statusCode = out.status;
      out.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
      const set = out.headers.getSetCookie();
      if (set.length) res.setHeader('set-cookie', [...[res.getHeader?.('set-cookie') ?? []].flat().map(String), ...set]);
      res.end(await out.text());
    } catch (e) {
      if (next) next(e); else throw e;
    }
  }

  return { login, callback, logout, handle, express, session, withCookies };
}

async function fingerprint(value: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))).subarray(0, 12));
}

function withCookies(response: Response, cookies: string[]): Response {
  if (!cookies.length) return response;
  const out = new Response(response.body, response);
  for (const c of cookies) out.headers.append('set-cookie', c);
  return out;
}

export type OAuth = ReturnType<typeof createOAuth>;
