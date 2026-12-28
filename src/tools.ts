import type { SpotifyClient } from './client.js';
import { invalid, SpotifyError } from './errors.js';
import { catalog } from './generated/catalog.js';
import type { JsonSchema, OperationInfo } from './operations.js';
import type { PagedRequest } from './pagination.js';

export { catalog as operations, type JsonSchema, type OperationInfo };

export interface ToolOptions {
  /** Expose operations that change the user's account. Default false. */
  allowWrites?: boolean;
  /** Operation names or namespace globs such as `player.*`. */
  include?: readonly string[];
  exclude?: readonly string[];
  maxItems?: number;
}

export interface Tool {
  name: string;
  operation: string;
  description: string;
  inputSchema: OperationInfo['input'];
  readOnly: boolean;
  execute(input?: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>;
}

const matches = (patterns: readonly string[], name: string) => patterns.some((p) => p === name || p === '*' || (p.endsWith('.*') && name.startsWith(p.slice(0, -1))));

function check(name: string, schema: JsonSchema, v: unknown): void {
  const fail = (why: string) => { throw invalid(`${name} ${why}`); };
  if (schema.anyOf) {
    if (!schema.anyOf.some((s) => { try { check(name, s, v); return true; } catch { return false; } })) fail('has an invalid value');
    return;
  }
  switch (schema.type) {
    case 'string':
      if (typeof v !== 'string') fail('must be a string');
      if (schema.enum && !schema.enum.includes(v as string)) fail(`must be one of ${schema.enum.join(', ')}`);
      break;
    case 'integer':
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v) || (schema.type === 'integer' && !Number.isInteger(v))) fail(`must be ${schema.type === 'integer' ? 'an integer' : 'a number'}`);
      if (schema.minimum !== undefined && (v as number) < schema.minimum) fail(`must be at least ${schema.minimum}`);
      if (schema.maximum !== undefined && (v as number) > schema.maximum) fail(`must be at most ${schema.maximum}`);
      break;
    case 'boolean':
      if (typeof v !== 'boolean') fail('must be a boolean');
      break;
    case 'array':
      if (!Array.isArray(v)) fail('must be an array');
      for (const item of v as unknown[]) check(`${name}[]`, schema.items ?? {}, item);
      break;
    case 'object':
      if (!v || typeof v !== 'object' || Array.isArray(v)) fail('must be an object');
      break;
  }
}

export function validateInput(schema: OperationInfo['input'], input: Record<string, unknown>): Record<string, unknown> {
  check('input', schema, input);
  for (const k of schema.required) if (input[k] === undefined || input[k] === null) throw invalid(`${k} is required`);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (!Object.hasOwn(schema.properties, k)) throw invalid(`Unknown parameter: ${k}`);
    if (v === undefined || v === null) continue;
    check(k, schema.properties[k]!, v);
    out[k] = v;
  }
  return out;
}

export function findOperation(name: string): OperationInfo {
  const op = catalog.find((o) => o.name === name);
  if (!op) throw invalid(`Unknown operation: ${name}`);
  return op;
}

export async function runOperation(client: SpotifyClient, name: string, input: Record<string, unknown>, { all, signal }: { all?: number; signal?: AbortSignal } = {}) {
  const op = findOperation(name);
  const result = client.call(name, validateInput(op.input, input), { signal });
  return all !== undefined && op.paged ? (result as unknown as PagedRequest<unknown>).all({ maxItems: all }) : await result;
}

export function createTools(client: SpotifyClient, { allowWrites = false, include, exclude = [], maxItems = 200 }: ToolOptions = {}): Tool[] {
  return catalog
    .filter((o) => (allowWrites || !o.write) && !o.deprecated && (!o.businessOnly || client.tier === 'business')
      && (!include || matches(include, o.name)) && !matches(exclude, o.name))
    .map((o) => {
      const properties = { ...o.input.properties };
      if (o.paged) properties.max_items = { type: 'integer', minimum: 1, maximum: maxItems, description: 'Collect up to this many items across pages instead of returning one page.' };
      const inputSchema = { ...o.input, properties };
      return {
        name: `spotify_${o.name.replace('.', '_').replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}`,
        operation: o.name,
        description: `${o.summary}.${o.scopes.length ? ` Requires scope: ${o.scopes.map((s) => s.join(' + ')).join(' or ')}.` : ''}`,
        inputSchema,
        readOnly: !o.write,
        async execute(input = {}, signal) {
          const { max_items, ...params } = validateInput(inputSchema, input);
          for (const v of Object.values(params)) if (Array.isArray(v) && v.length > maxItems) throw invalid(`At most ${maxItems} items per call`);
          return (await runOperation(client, o.name, params, { all: max_items as number | undefined, signal })) ?? null;
        },
      };
    });
}

export function describeError(e: unknown) {
  return e instanceof SpotifyError
    ? { error: { code: e.code, message: e.message, status: e.status, reason: e.reason, retryAfter: e.retryAfter } }
    : { error: { code: 'internal_error', message: e instanceof Error ? e.message : String(e) } };
}
