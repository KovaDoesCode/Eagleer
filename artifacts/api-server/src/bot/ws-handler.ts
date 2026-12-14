//This shit doesn't make sense to me, but it works so I'm not touching it. 
import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage } from "http";
import { Server } from "http";
import { botManager } from "./manager";
import { handleCommand } from "./commands";
import { logger } from "../lib/logger";

type ConnectMessage = {
  type: "connect";
  protocol: "minecraft" | "eagler";
  host: string;
  port: number;
  username: string;
  version?: string;
  secure?: boolean;
  proxyUrl?: string;
};

function isConnectMessage(value: unknown): value is ConnectMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  return (
    message.type === "connect" &&
    (message.protocol === "minecraft" || message.protocol === "eagler") &&
    typeof message.host === "string" &&
    message.host.length > 0 &&
    message.host.length <= 253 &&
    !/\s/.test(message.host) &&
    Number.isInteger(message.port) &&
    (message.port as number) >= 1 &&
    (message.port as number) <= 65535 &&
    typeof message.username === "string" &&
    /^[A-Za-z0-9_]{1,16}$/.test(message.username) &&
    (message.version === undefined ||
      (typeof message.version === "string" && message.version.length <= 32)) &&
    (message.secure === undefined || typeof message.secure === "boolean") &&
    (message.proxyUrl === undefined ||
      (typeof message.proxyUrl === "string" && message.proxyUrl.length <= 512))
  );
}

export function attachWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    logger.info({ url: req.url }, "WebSocket client connected");
    botManager.addSocket(ws);

    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === "command" && typeof msg.command === "string") {
          const result = handleCommand(msg.command);
          if (msg.command.trim().toLowerCase() === "clear") {
            ws.send(JSON.stringify({ type: "clear" }));
          }
          if (!result.handled) {
            ws.send(
              JSON.stringify({
                type: "log",
                level: "error",
                message: result.error || "Unknown command",
              })
            );
          }
        }
        if (isConnectMessage(msg)) {
          if (msg.protocol === "eagler") {
            void botManager.connectEagler(
              msg.host,
              msg.port,
              msg.username,
              msg.version || "1.12.2",
              msg.secure !== false,
              msg.proxyUrl || undefined,
            );
          } else {
            botManager.connect(msg.host, msg.port, msg.username, msg.version, msg.proxyUrl || undefined);
          }
        } else if (msg.type === "connect") {
          botManager.log("error", "Invalid connection settings. Check host, port, username, version, and SOCKS5 proxy URL.");
        }
      } catch (err) {
        logger.error({ err }, "Error handling WS message");
      }
    });

    ws.on("close", () => {
      logger.info("WebSocket client disconnected");
      botManager.removeSocket(ws);
    });

    ws.on("error", (err) => {
      logger.error({ err }, "WebSocket error");
      botManager.removeSocket(ws);
    });
  });

  logger.info("WebSocket server attached at /ws");
  return wss;
}
