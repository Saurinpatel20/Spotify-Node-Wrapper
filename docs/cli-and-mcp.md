# CLI, tools and MCP

## Command line

Set `SPOTIFY_CLIENT_ID`. Add `SPOTIFY_CLIENT_SECRET` for app-only access, or sign in:

```bash
npx spotify-node-wrapper login                 # read-only scopes
npx spotify-node-wrapper login --write         # include write scopes
npx spotify-node-wrapper list player
npx spotify-node-wrapper help search
npx spotify-node-wrapper search "daft punk" track,artist --limit 5 --best_match
npx spotify-node-wrapper library.tracks --all 500 --compact
npx spotify-node-wrapper player.volume 40
npx spotify-node-wrapper logout
```

Every method in the [reference](./api.md) is a command. Required parameters are positional, options are `--flags`, and lists are comma-separated. `--input '{...}'` passes parameters as JSON. `playlists.setCover` takes a file path.

The login is saved to `~/.config/spotify-node-wrapper/token.json`. Override it with `--token-file`. `--tier` (or `SPOTIFY_TIER`) and `--market` apply to every command.

## Tools

`createTools` turns operations into framework-neutral tools with a JSON Schema and validated input.

```ts
import { createTools } from 'spotify-node-wrapper/tools';

const tools = createTools(spotify, { include: ['search', 'player.*'], allowWrites: true });
const tool = tools.find((t) => t.name === 'spotify_search')!;
await tool.execute({ q: 'nina simone', type: ['artist'] });
```

Tools are read-only unless `allowWrites` is set. Paginated tools accept `max_items`, capped by the `maxItems` option (default 200).

With the AI SDK:

```ts
import { tool, jsonSchema } from 'ai';

const aiTools = Object.fromEntries(tools.map((t) => [t.name, tool({
  description: t.description,
  inputSchema: jsonSchema<Record<string, unknown>>(t.inputSchema as any),
  execute: (input, { abortSignal }) => t.execute(input, abortSignal),
})]));
```

## MCP server

> Spotify's [Developer Terms](https://developer.spotify.com/terms) restrict using Spotify content to train, or ingesting it into, machine learning and AI models. Check that your use is permitted before connecting an agent.

```json
{
  "mcpServers": {
    "spotify": {
      "command": "npx",
      "args": ["-y", "spotify-node-wrapper", "mcp", "--compact"],
      "env": { "SPOTIFY_CLIENT_ID": "your-client-id" }
    }
  }
}
```

Run `npx spotify-node-wrapper login` once beforehand. Flags: `--write`, `--compact`, `--include`, `--exclude`.

`--compact` replaces the per-operation tools with `spotify_list_operations` and `spotify_call`.

To embed the server:

```ts
import { createMcpServer, serveStdio } from 'spotify-node-wrapper/mcp';

const server = createMcpServer(spotify, { compact: true });
await serveStdio(server);
// or, behind your own authentication: server.fetch(request)
```

The built-in server speaks the 2025 MCP protocol over stdio and stateless Streamable HTTP. HTTP requests must be sent as `application/json`. It has no authentication of its own, so never expose `server.fetch` publicly.
