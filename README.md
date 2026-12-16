# Eagleer V3

Eagleer is a browser-based control console for a Minecraft bot. It supports
standard Minecraft servers over TCP and Eaglercraft servers over WebSocket,
with a live terminal, connection status, and server checks.

> Use Eagleer only on servers you own or have permission to access, and follow
> their rules. The API server does not authenticate WebSocket clients; do not
> expose it to untrusted networks without adding access controls.

## Features

- Connect a bot to Minecraft or Eaglercraft servers.
- View bot status, position, health, food, players, inventory, and terminal
  output.
- Send chat, movement, camera, and other supported bot commands.
- Check server availability before connecting.
- Optionally route an individual bot connection through a SOCKS5/SOCKS5h proxy.

## Requirements

- Node.js 24
- pnpm

## Local development

Install workspace dependencies from the repository root:

```sh
pnpm install --frozen-lockfile
```

Start the API server and web console together from the repository root:

```sh
pnpm dev
```

The API server uses port `3000`; the console uses port `5173` and opens the
address printed in the terminal. Press `Ctrl+C` to stop both services. The
development WebSocket proxy expects the API server at `127.0.0.1:3000`.

To start either service on its own:

```sh
PORT=3000 pnpm --filter @workspace/api-server run dev
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/eagler-console run dev
```

To run the API server on a different port, update the WebSocket proxy target in
[`artifacts/eagler-console/vite.config.ts`](./artifacts/eagler-console/vite.config.ts)
as well. Both the API server and the Vite console require a `PORT`; the console
also requires `BASE_PATH` (use `/` for local root hosting).
The WebSocket endpoint remains at the site root (`/ws`) even when the console
is served from a non-root `BASE_PATH`.

## Using the console

1. Open **Bot Control** to configure one bot, or **Console** to use the command terminal.
2. Select **Minecraft Java** or **Eaglercraft** in Bot Control.
3. Enter the server address, port, and bot name. The version is optional;
   Eaglercraft defaults to `1.12.2`.
4. Optionally enter a SOCKS5/SOCKS5h URL, then choose **Connect**. Use
   URL-encoded credentials if the proxy URL contains special characters.
5. Enter `help` in the terminal for the supported commands.

Bot Control defaults, protocol settings, commands, transport, runtime limits,
and validation limits can be edited in
[`botConfig.ts`](./artifacts/eagler-console/src/config/botConfig.ts).

The **Server Checker** and **Test server** controls check server availability.
For servers that require authentication, use the appropriate server command
only when authorized.

## How Eaglercraft packet bridging works

TypeScript does not automatically translate the protocols. The API server
implements a small bridge in
[`artifacts/api-server/src/bot/eagler-proxy.ts`](./artifacts/api-server/src/bot/eagler-proxy.ts),
using Node.js buffers and sockets:

1. It connects to the Eaglercraft server over WebSocket and performs the
   Eaglercraft-specific version and login handshake.
2. After that handshake, it opens a local TCP socket for Mineflayer. The bot
   manager starts Mineflayer against this local socket, so Mineflayer can use
   its normal Minecraft TCP connection flow.
3. During gameplay, it adapts packet framing in both directions. Eaglercraft
   sends one Minecraft packet body in each binary WebSocket message, without a
   TCP length prefix. Mineflayer uses a TCP byte stream with a VarInt packet
   length. The bridge adds that length for packets going to Mineflayer and
   parses and removes it for packets going back to Eaglercraft.
4. It buffers incomplete TCP packets and game messages received before
   Mineflayer is ready. It also consumes Mineflayer's initial Minecraft
   handshake and login-start packets because the Eaglercraft handshake has
   already performed that work.
5. Eaglercraft handles the login-success message internally, so the bridge
   supplies Mineflayer with a synthetic Minecraft Login Success packet to move
   it into the game state before forwarding gameplay packets.

This is primarily a handshake and framing adapter, not a full translation of
every Minecraft packet or its fields. It relies on the Eaglercraft server's
game packets being compatible with the Minecraft protocol version Mineflayer
uses; the current version selection maps to Minecraft 1.8.8 or 1.12.2.

## Workspace commands

Run these from the repository root:

| Command | Description |
| --- | --- |
| `pnpm run typecheck` | Type-check workspace libraries and artifacts |
| `pnpm run build` | Type-check and build workspace packages |
| `pnpm --filter @workspace/api-server run dev` | Build and start the API server |
| `pnpm --filter @workspace/eagler-console run dev` | Start the Vite console |
| `pnpm --filter @workspace/api-spec run codegen` | Regenerate API clients and schemas from the OpenAPI spec |

The API server health endpoint is `GET /api/healthz`. The console uses the
`/ws` WebSocket endpoint for bot commands and status updates.

## Project layout

```text
artifacts/
  api-server/       Express API and bot/WebSocket handlers
  eagler-console/   React + Vite browser console
lib/
  api-spec/         OpenAPI specification and code generation config
  api-client-react/ Generated React API client
  api-zod/          Generated Zod API schemas
  db/               Drizzle database package
scripts/            Workspace scripts
```

## License

This Eagleer is licensed under the MIT License.


## AI Usage

AI/CoPilot was used to create this README and for the frontend. The backend is human made.


## This was originally made in replit so ya :p
