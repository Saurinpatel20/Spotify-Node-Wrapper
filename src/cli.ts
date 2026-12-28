import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { SpotifyClient } from './client.js';
import { invalid, SpotifyError } from './errors.js';
import { createMcpServer, serveStdio } from './mcp.js';
import { fileTokenStore, loginWithBrowser, openBrowser } from './node.js';
import type { JsonSchema, OperationInfo, Tier } from './operations.js';
import { describeError, findOperation, operations, runOperation } from './tools.js';

declare const __VERSION__: string;

const help = `spotify-node-wrapper ${__VERSION__}

Usage:
  spotify-node-wrapper login [--scopes a,b] [--write]
  spotify-node-wrapper logout
  spotify-node-wrapper list [filter]
  spotify-node-wrapper help <operation>
  spotify-node-wrapper <operation> [args...] [--param value] [--all [n]]
  spotify-node-wrapper mcp [--write] [--compact] [--include player.*,search]

Options:
  --tier personal|business   API tier (default: $SPOTIFY_TIER or personal)
  --market XX                Default market
  --compact                  Single-line JSON output
  --token-file path          Where the login is stored

Environment: SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN, SPOTIFY_ACCESS_TOKEN, SPOTIFY_REDIRECT_URI

Examples:
  spotify-node-wrapper search "daft punk" track,artist --limit 5
  spotify-node-wrapper library.tracks --all 500
  spotify-node-wrapper player.play --context_uri spotify:album:4aawyAB9vmqN3uQ7FjRGTy`;

const list = (s?: string) => s?.split(',').map((x) => x.trim()).filter(Boolean);

function coerce(schema: JsonSchema, raw: string): unknown {
  if (schema.anyOf) return /^\d+$/.test(raw) ? Number(raw) : JSON.parse(raw);
  switch (schema.type) {
    case 'integer': case 'number': return Number(raw);
    case 'boolean':
      if (raw !== 'true' && raw !== 'false') throw invalid(`Expected true or false, got ${raw}`);
      return raw === 'true';
    case 'array': return raw.startsWith('[') ? JSON.parse(raw) : list(raw);
    default: return raw;
  }
}

function operationInput(op: OperationInfo, argv: string[]) {
  const input: Record<string, unknown> = {};
  const positional: string[] = [];
  let all: number | undefined;
  const props = op.input.properties;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) { positional.push(a); continue; }
    const eq = a.indexOf('=');
    const key = a.slice(2, eq < 0 ? undefined : eq).replace(/-/g, '_');
    let value = eq < 0 ? undefined : a.slice(eq + 1);
    if (key === 'all') {
      if (!op.paged) throw invalid(`${op.name} is not paginated`);
      if (value === undefined && /^\d+$/.test(argv[i + 1] ?? '')) value = argv[++i];
      all = value === undefined ? Infinity : Number(value);
      continue;
    }
    if (key === 'input') { Object.assign(input, JSON.parse(value ?? argv[++i] ?? '')); continue; }
    const schema = Object.hasOwn(props, key) ? props[key] : undefined;
    if (!schema) throw invalid(`Unknown option --${key} for ${op.name}. See: help ${op.name}`);
    if (value === undefined) value = schema.type === 'boolean' && !/^(true|false)$/.test(argv[i + 1] ?? '') ? 'true' : argv[++i];
    if (value === undefined) throw invalid(`--${key} needs a value`);
    input[key] = coerce(schema, value);
  }
  const free = op.args.filter((k) => !(k in input));
  free.forEach((k, i) => {
    const schema = props[k]!;
    if (positional[i] === undefined) return;
    if (schema.type === 'array' && i === free.length - 1) input[k] = positional.splice(i).flatMap((p) => coerce(schema, p) as string[]);
    else input[k] = coerce(schema, positional[i]!);
  });
  if (positional.length > free.length) throw invalid(`Too many arguments for ${op.name}`);
  if (op.name === 'playlists.setCover' && typeof input.image === 'string') input.image = readFileSync(input.image).toString('base64');
  return { input, all };
}

async function main(argv: string[]) {
  const globals: Record<string, string | boolean> = {};
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    const [flag, inline] = a.split(/=(.*)/s) as [string, string | undefined];
    if (flag === '--tier' || flag === '--market' || flag === '--token-file') globals[flag.slice(2)] = inline ?? argv[++i] ?? '';
    else if (flag === '--compact' || flag === '--version' || flag === '--help') globals[flag.slice(2)] = true;
    else rest.push(a);
  }
  const [command, ...args] = rest;
  const tier = (globals.tier ?? process.env.SPOTIFY_TIER ?? 'personal') as Tier;
  const print = (v: unknown) => console.log(JSON.stringify(v ?? { ok: true }, null, globals.compact ? undefined : 2));
  const tokenFile = (globals['token-file'] as string | undefined) ?? join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'spotify-node-wrapper', 'token.json');
  const store = fileTokenStore(tokenFile);
  const available = operations.filter((o) => !o.businessOnly || tier === 'business');

  if (globals.version) return console.log(__VERSION__);
  if (!command || ((command === 'help' || globals.help) && !(command === 'help' ? args[0] : command))) return console.log(help);

  if (command === 'help' || globals.help) {
    const op = findOperation(command === 'help' ? args[0]! : command);
    console.log(`${op.name} ${op.args.map((a) => `<${a}>`).join(' ')}\n${op.summary} (${op.method} ${op.path})\n`);
    for (const [k, s] of Object.entries(op.input.properties)) {
      const type = s.enum?.join('|') ?? (s.type === 'array' ? `${s.items?.enum?.join('|') ?? s.items?.type},...` : s.type ?? 'json');
      console.log(`  ${(op.args.includes(k) ? k : `--${k}`).padEnd(20)} ${type}  ${s.description ?? ''}`);
    }
    return;
  }
  if (command === 'list') {
    for (const o of available) if (!args[0] || o.name.toLowerCase().includes(args[0].toLowerCase())) console.log(`${o.name.padEnd(26)} ${o.summary}`);
    return;
  }
  if (command === 'logout') { await store.delete(); return console.error('Signed out.'); }
  if (command === 'login') {
    const { values } = parseArgs({ args, options: { scopes: { type: 'string' }, write: { type: 'boolean' } } });
    const scopes = list(values.scopes) ?? [...new Set(available.filter((o) => values.write || !o.write).flatMap((o) => o.scopes.flat()))].sort();
    await store.set(await loginWithBrowser({ scopes, onUrl: (url) => { console.error(`Opening your browser to sign in:\n${url}`); openBrowser(url); } }));
    return console.error(`Signed in. Token saved to ${tokenFile}`);
  }

  const { SPOTIFY_ACCESS_TOKEN: access, SPOTIFY_REFRESH_TOKEN: refresh, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  const client = new SpotifyClient({
    tier, market: globals.market as string | undefined,
    ...(access ? { auth: access } : refresh ? {} : { tokenStore: store, requireUser: !secret || !!(await store.get()) }),
    ...(command === 'mcp' && { cache: { ttlMs: 30000 } }),
  });

  if (command === 'mcp') {
    const { values } = parseArgs({ args, options: { write: { type: 'boolean' }, include: { type: 'string' }, exclude: { type: 'string' } } });
    return serveStdio(createMcpServer(client, { allowWrites: values.write, compact: !!globals.compact, include: list(values.include), exclude: list(values.exclude) }));
  }
  const op = findOperation(command);
  const { input, all } = operationInput(op, args);
  print(await runOperation(client, op.name, input, { all }));
}

main(process.argv.slice(2)).catch((e) => {
  console.error(JSON.stringify(describeError(e)));
  if (e instanceof SpotifyError && e.code === 'reauth_required') console.error('Run `spotify-node-wrapper login` to sign in.');
  process.exitCode = 1;
});
