# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- After importing, run `pnpm install --frozen-lockfile` from the workspace root before starting services.
- Start the console with the managed workflow `artifacts/eagler-console: web` and the backend with `artifacts/api-server: API Server`. The workflows supply the required `PORT` and `BASE_PATH`; run both for the console to work.
- Check backend readiness at `/api/healthz`; bot commands use the `/ws` WebSocket route.
- The console connection form supports direct connections or a SOCKS5/SOCKS5h proxy for one bot session. Proxy URLs are kept in memory for that session and omitted from logs; proxy credentials in URLs should be URL-encoded.
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### Eagleer V3 (`artifacts/eagler-console`)
- Web-based terminal UI for controlling a Minecraft bot
- React + Vite, dark green terminal aesthetic
- WebSocket-connected to the API server at `/ws`
- Commands: `connect`, `disconnect`, `chat`, `move`, `jump`, `attack`, `players`, `inventory`, `status`, etc.
- Tab autocomplete + command history

### API Server (`artifacts/api-server`)
- Express 5 server handling HTTP + WebSocket at `/ws`
- **mineflayer** bot manager at `src/bot/manager.ts`
- Command parser at `src/bot/commands.ts`
- WebSocket handler at `src/bot/ws-handler.ts`
- mineflayer is externalized in esbuild (not bundled)

## WebSocket Protocol

Messages from client to server: `{ type: "command", command: "<string>" }`

Messages from server to client:
- `{ type: "log", level: "info"|"warn"|"error"|"success", message: "..." }`
- `{ type: "state", data: BotState }`
- `{ type: "clear" }` — clears the terminal
- `{ type: "chat", message: "..." }` — in-game chat
