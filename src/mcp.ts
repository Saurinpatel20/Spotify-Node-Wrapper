import type { SpotifyClient } from './client.js';
import { invalid } from './errors.js';
import { createTools, describeError, type Tool, type ToolOptions } from './tools.js';

declare const __VERSION__: string;

export interface McpOptions extends ToolOptions {
  /** Expose two generic tools (list and call) instead of one tool per operation. */
  compact?: boolean;
}

type Id = string | number | null;
export interface JsonRpcMessage { jsonrpc?: string; id?: Id; method?: string; params?: Record<string, any> }
export type JsonRpcResponse = { jsonrpc: '2.0'; id: Id } & ({ result: unknown } | { error: { code: number; message: string } });

const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const rpcError = (id: Id, code: number, message: string): JsonRpcResponse => ({ jsonrpc: '2.0', id, error: { code, message } });

function compactTools(tools: Tool[]): Tool[] {
  const byOp = new Map(tools.map((t) => [t.operation, t]));
  return [
    {
      name: 'spotify_list_operations', operation: '', readOnly: true,
      description: 'List available Spotify operations. Pass `operation` to get its input schema.',
      inputSchema: { type: 'object', properties: { operation: { type: 'string' } }, required: [], additionalProperties: false },
      async execute(input = {}) {
        if (input.operation === undefined) return tools.map((t) => ({ operation: t.operation, description: t.description }));
        const t = byOp.get(String(input.operation));
        if (!t) throw invalid(`Unknown or disabled operation: ${input.operation}`);
        return { operation: t.operation, description: t.description, inputSchema: t.inputSchema };
      },
    },
    {
      name: 'spotify_call', operation: '', readOnly: tools.every((t) => t.readOnly),
      description: 'Run a Spotify operation from spotify_list_operations.',
      inputSchema: { type: 'object', properties: { operation: { type: 'string', enum: [...byOp.keys()] }, params: { type: 'object' } }, required: ['operation'], additionalProperties: false },
      async execute(input = {}, signal) {
        const t = byOp.get(String(input.operation));
        if (!t) throw invalid(`Unknown or disabled operation: ${input.operation}`);
        return t.execute((input.params ?? {}) as Record<string, unknown>, signal);
      },
    },
  ];
}

export function createMcpServer(client: SpotifyClient, { compact = false, ...options }: McpOptions = {}) {
  const all = createTools(client, options);
  const tools = compact ? compactTools(all) : all;
  const byName = new Map(tools.map((t) => [t.name, t]));
  const inflight = new Map<Id, AbortController>();

  async function dispatch(msg: JsonRpcMessage, calls: Map<Id, AbortController>): Promise<JsonRpcResponse | null> {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return msg && typeof msg === 'object' && ('result' in msg || 'error' in msg) ? null : rpcError(null, -32600, 'Invalid request');
    }
    const params = msg.params ?? {};
    if (msg.id === undefined) {
      if (msg.method === 'notifications/cancelled') calls.get(params.requestId)?.abort();
      return null;
    }
    const id = msg.id;
    const ok = (result: unknown): JsonRpcResponse => ({ jsonrpc: '2.0', id, result });
    switch (msg.method) {
      case 'initialize':
        return ok({
          protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'spotify-node-wrapper', version: __VERSION__ },
          instructions: 'IDs accept bare Spotify IDs, spotify: URIs or open.spotify.com links.',
        });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({
          tools: tools.map((t) => ({
            name: t.name, description: t.description, inputSchema: t.inputSchema,
            annotations: { readOnlyHint: t.readOnly, destructiveHint: /remove|replace/i.test(t.operation) || (!t.readOnly && compact), openWorldHint: true },
          })),
        });
      case 'tools/call': {
        const tool = byName.get(params.name);
        if (!tool) return rpcError(id, -32602, `Unknown tool: ${params.name}`);
        const controller = new AbortController();
        calls.set(id, controller);
        try {
          const result = await tool.execute(params.arguments ?? {}, controller.signal);
          return ok({ content: [{ type: 'text', text: JSON.stringify(result) }] });
        } catch (e) {
          if (controller.signal.aborted) return null;
          return ok({ content: [{ type: 'text', text: JSON.stringify(describeError(e)) }], isError: true });
        } finally {
          calls.delete(id);
        }
      }
      default:
        return rpcError(id, -32601, `Method not found: ${msg.method}`);
    }
  }

  const handle = (msg: JsonRpcMessage) => dispatch(msg, inflight);

  async function fetchHandler(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    // Browsers send other content types cross-origin without a preflight, which would let any site call a local server.
    if (request.headers.get('content-type')?.split(';')[0]!.trim().toLowerCase() !== 'application/json') return new Response(null, { status: 415 });
    let msg: JsonRpcMessage;
    try { msg = await request.json(); } catch { return Response.json(rpcError(null, -32700, 'Parse error'), { status: 400 }); }
    // Separate HTTP clients can reuse the same request IDs.
    const res = await dispatch(msg, new Map());
    return res ? Response.json(res) : new Response(null, { status: 202 });
  }

  return { tools, handle, fetch: fetchHandler };
}

export type McpServer = ReturnType<typeof createMcpServer>;

export async function serveStdio(server: McpServer, input: AsyncIterable<string | Uint8Array> = process.stdin, output: { write(s: string): unknown } = process.stdout): Promise<void> {
  const decoder = new TextDecoder();
  const pending = new Set<Promise<void>>();
  const write = (r: JsonRpcResponse | null) => { if (r) output.write(`${JSON.stringify(r)}\n`); };
  const line = (text: string) => {
    if (!text.trim()) return;
    let msg: JsonRpcMessage;
    try { msg = JSON.parse(text); } catch { return write(rpcError(null, -32700, 'Parse error')); }
    const p = server.handle(msg).then(write, (e) => write(rpcError(msg?.id ?? null, -32603, String(e?.message ?? e))));
    pending.add(p);
    void p.finally(() => pending.delete(p));
  };
  let buffer = '';
  for await (const chunk of input) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) { line(buffer.slice(0, i)); buffer = buffer.slice(i + 1); }
  }
  line(buffer);
  await Promise.all(pending);
}
