import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { completeAuthorization, createAuthorizationRequest, type AuthOptions, type AuthorizeOptions, type Token } from './auth.js';
import { invalid, SpotifyError } from './errors.js';
import { tokenStore, type Store, type TokenStore } from './store.js';

async function readText(path: string) {
  try { return await readFile(path, 'utf8'); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}

async function writeAtomic(path: string, text: string) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = `${path}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    await writeFile(tmp, text, { mode: 0o600 });
    await rename(tmp, path);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}

export function fileStore(directory: string): Store {
  const file = (key: string) => join(directory, `${createHash('sha256').update(key).digest('hex')}.json`);
  return {
    async get(key) {
      const raw = await readText(file(key));
      if (raw === null) return null;
      const { v, e } = JSON.parse(raw) as { v: string; e?: number };
      if (e !== undefined && e <= Date.now()) { await rm(file(key), { force: true }); return null; }
      return v;
    },
    set: (key, v, ttlMs) => writeAtomic(file(key), JSON.stringify({ v, e: ttlMs === undefined ? undefined : Date.now() + ttlMs })),
    delete: (key) => rm(file(key), { force: true }),
  };
}

export function fileTokenStore(path: string): TokenStore {
  return tokenStore({ get: () => readText(path), set: (_, v) => writeAtomic(path, v), delete: () => rm(path, { force: true }) });
}

export function openBrowser(url: string) {
  const [cmd, ...args] = process.platform === 'darwin' ? ['open', url]
    : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : ['xdg-open', url];
  spawn(cmd!, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

export interface LocalLoginOptions extends AuthOptions, Pick<AuthorizeOptions, 'redirectUri' | 'scopes' | 'showDialog'> {
  onUrl?: (url: string) => void;
  loginTimeoutMs?: number;
  signal?: AbortSignal;
}

export async function loginWithBrowser(options: LocalLoginOptions = {}): Promise<Token> {
  const redirect = new URL(options.redirectUri ?? process.env.SPOTIFY_REDIRECT_URI ?? 'http://127.0.0.1:8888/callback');
  const host = redirect.hostname.replace(/^\[|\]$/g, '');
  if (redirect.protocol !== 'http:' || (host !== '127.0.0.1' && host !== '::1')) throw invalid('loginWithBrowser needs an http://127.0.0.1 or http://[::1] redirect URI.');
  options.signal?.throwIfAborted();

  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(redirect.port === '' ? 80 : Number(redirect.port), host, () => { server.off('error', reject); resolve(); });
  });
  redirect.port = String((server.address() as AddressInfo).port);
  const redirectUri = redirect.href;
  let timer: NodeJS.Timeout | undefined;
  let onAbort: (() => void) | undefined;
  try {
    const pending = await createAuthorizationRequest({ ...options, redirectUri });
    return await new Promise<Token>((resolve, reject) => {
      let handled = false;
      server.on('request', (req, res) => {
        const url = new URL(req.url ?? '/', redirectUri);
        const reply = (status: number, text: string) => res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', connection: 'close' }).end(text);
        if (url.pathname !== redirect.pathname) return reply(404, 'Not found');
        // Stray requests without our state must not cancel the login.
        if (url.searchParams.get('state') !== pending.state || handled) return reply(400, 'Invalid or expired login request.');
        handled = true;
        completeAuthorization(url, pending, { ...options, redirectUri }).then(
          (token) => { reply(200, 'Signed in to Spotify. You can close this tab.'); resolve(token); },
          (e: Error) => { reply(400, `Sign-in failed: ${e.message}`); reject(e); },
        );
      });
      timer = setTimeout(() => reject(new SpotifyError('Timed out waiting for Spotify sign-in', { code: 'timeout' })), options.loginTimeoutMs ?? 300000);
      onAbort = () => reject(options.signal!.reason);
      if (options.signal?.aborted) return onAbort();
      options.signal?.addEventListener('abort', onAbort, { once: true });
      if (options.onUrl) options.onUrl(pending.url);
      else { console.error(`Open this URL to sign in:\n${pending.url}`); openBrowser(pending.url); }
    });
  } finally {
    clearTimeout(timer);
    if (onAbort) options.signal?.removeEventListener('abort', onAbort);
    server.close();
    server.closeIdleConnections();
  }
}
