import type { BotConnectionRequest } from "@/hooks/useBot";

export type BotFormConfig = {
  protocol: BotConnectionRequest["protocol"];
  host: string;
  port: string;
  username: string;
  version: string;
  secure: boolean;
};

// Edit this file to change Bot Control's defaults and behavior.
export const BOT_CONFIG = {
  defaults: {
    protocol: "minecraft", // Protocol selected when Bot Control opens: "minecraft" or "eagler".
    host: "", // Initial server address; leave blank to require the user to enter one.
    port: "25565", // Initial port for the selected protocol.
    username: "EagleBot", // Initial name for the single bot.
    version: "", // Initial version; blank uses the protocol's default below.
    secure: true, // Use WSS by default when Eaglercraft is selected.
  },
  protocolDefaults: {
    minecraft: { port: "25565", version: "" }, // Blank version lets Mineflayer detect it.
    eagler: { port: "443", version: "1.12.2" }, // Eaglercraft's default secure WebSocket port and version.
  },
  commands: {
    connect: {
      minecraft: "connect", // Must match the API server's Minecraft command.
      eagler: "eagler", // API-server alias for "connect-eagler".
    },
    chat: "chat", // Prefix used to send a message through the connected bot.
    disconnect: "disconnect", // Command used by the Stop button.
    websocket: { secure: "wss", insecure: "ws" }, // Eaglercraft connection mode suffix.
  },
  transport: {
    websocketPath: "/ws", // Same-origin WebSocket route used by the browser.
  },
  preview: {
    missingHost: "<server>", // Placeholder shown in the generated command preview.
    missingUsername: "<bot-name>",
    missingPort: "<port>",
  },
  runtime: {
    maxLogEntries: 500, // Maximum activity entries retained in the browser.
    reconnectDelayMs: 3000, // Wait time before reconnecting the browser's WebSocket.
  },
  validation: {
    maxHostLength: 253, // Maximum accepted server-address length.
    minPort: 1, // Lowest valid server port.
    maxPort: 65535, // Highest valid server port.
    maxUsernameLength: 16, // Maximum bot-name length.
    usernamePattern: /^[A-Za-z0-9_]+$/, // Allowed bot-name characters; length is set above.
    maxVersionLength: 32, // Maximum protocol-version string length.
  },
} as const;

export function buildConnectionCommand(config: BotFormConfig) {
  const host = config.host.trim() || BOT_CONFIG.preview.missingHost;
  const username = config.username.trim() || BOT_CONFIG.preview.missingUsername;
  const port = Number(config.port) || BOT_CONFIG.preview.missingPort;
  const version = config.version.trim() || BOT_CONFIG.protocolDefaults[config.protocol].version;

  if (config.protocol === "eagler") {
    const websocketMode = config.secure
      ? BOT_CONFIG.commands.websocket.secure
      : BOT_CONFIG.commands.websocket.insecure;
    return `${BOT_CONFIG.commands.connect.eagler} ${host} ${port} ${username} ${version} ${websocketMode}`;
  }

  return `${BOT_CONFIG.commands.connect.minecraft} ${host} ${port} ${username}${version ? ` ${version}` : ""}`;
}
