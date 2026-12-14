//This is one of the most important files in the project, DM me on discord if you want to change it and I'll help you out. My Discord is Dream_XD.1.
import { botManager } from "./manager";

export interface CommandResult {
  handled: boolean;
  error?: string;
}

function log(level: "info" | "warn" | "error" | "success", message: string) {
  botManager.log(level, message);
}

export function handleCommand(raw: string): CommandResult {
  const trimmed = raw.trim();
  if (!trimmed) return { handled: true };

  // Messages starting with "/" are Minecraft commands — send directly as chat
  if (trimmed.startsWith("/")) {
    botManager.chat(trimmed);
    return { handled: true };
  }

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  switch (cmd) {
    case "help": {
      const lines = [
        "Available commands (Made By Ur Goat Dream_XD):",
        "  connect-eagler <host> [port] [user] [ver] [ws]  - Connect to Eaglercraft (WebSocket) server",
        "  connect <host> [port] [username] [version]      - Connect to standard Minecraft (TCP)",
        "  disconnect                                       - Disconnect from server",
        "  chat <message>                                   - Send a chat message",
        "  say <message>                                    - Alias for chat",
        "  /command ...                                     - Send MC command directly (e.g. /login pass)",
        "",
        "  Movement:",
        "  move <forward|back|left|right> [ticks]          - Move in a direction for N ticks",
        "  walk <forward|back|left|right>                  - Walk continuously until stopwalk",
        "  stopwalk                                         - Stop continuous walking",
        "  jump                                             - Jump",
        "  sneak [off]                                      - Toggle sneaking",
        "  uncrouch                                         - Stop sneaking",
        "",
        "  Camera:",
        "  look <yaw> <pitch>                               - Look direction (radians)",
        "  lookd <yaw_deg> <pitch_deg>                      - Look direction (degrees, easier)",
        "",
        "  Combat / Info:",
        "  attack                                           - Attack nearest entity",
        "  respawn                                          - Respawn after death",
        "  players                                          - List online players",
        "  inv / inventory                                  - Show inventory",
        "  status                                           - Show bot status",
        "",
        "  Skin (Eaglercraft only):",
        "  skin <mc_username>                               - Set skin from a Minecraft Java account",
        "  skinclear                                        - Clear custom skin (use default)",
        "",
        "  Other:",
        "  ping <host> [port]                               - Check if a standard Minecraft server is online",
        "  pingeagler <host> [port] [ws]                   - Check if an Eaglercraft server is online",
        "  clear                                            - Clear the terminal",
        "  help                                             - Show this help",
        "",
        "  Example (port 443): connect-eagler play.monacoeducation.info MyBot",
        "  Example (port 8081): connect-eagler play.monacoeducation.info 8081 MyBot",
        "  Default port is 443 (wss://). Add 'ws' at end for non-SSL servers.",
        "  Tip: type /login <password> directly to authenticate on the server.",
      ];
      lines.forEach((l) => log("info", l));
      return { handled: true };
    }

    case "connect-eagler":
    case "eagler": {
      if (args.length < 1) {
        log("error", "Usage: connect-eagler <host> [port] [username] [version] [ws|wss]");
        log("info", "Example: connect-eagler play.monacoeducation.info 8081 MyBot 1.12.2");
        return { handled: true };
      }
      const host = args[0];

      const portCandidate = args[1];
      const portNum = portCandidate ? parseInt(portCandidate, 10) : NaN;
      const portIsValid = !isNaN(portNum) && portNum > 0 && portNum <= 65535 && /^\d+$/.test(portCandidate);

      let port: number;
      let username: string;
      let version: string;
      let protocol: string | undefined;

      const allArgs = args.slice(1).map((a) => a.toLowerCase());
      const protocolArg = allArgs.find((a) => a === "ws" || a === "wss");
      const isWss = protocolArg !== "ws";

      if (portIsValid) {
        port = portNum;
        username = args[2] || `EaglerBot_${Math.floor(Math.random() * 9000) + 1000}`;
        version = args[3] || "1.12.2";
        protocol = args[4]?.toLowerCase();
      } else {
        port = isWss ? 443 : 80;
        username = args[1] || `EaglerBot_${Math.floor(Math.random() * 9000) + 1000}`;
        version = args[2] || "1.12.2";
        protocol = args[3]?.toLowerCase();
      }

      const secure = isWss;
      log("info", `Parsed: host=${host} port=${port} user=${username} version=${version} ${secure ? "wss" : "ws"}://`);
      botManager.connectEagler(host, port, username, version, secure);
      return { handled: true };
    }

    case "connect": {
      if (args.length < 1) {
        log("error", "Usage: connect <host> [port] [username] [version]");
        return { handled: true };
      }
      const host = args[0];
      const port = args[1] ? parseInt(args[1]) : 25565;
      const username = args[2] || `Bot_${Math.floor(Math.random() * 9000) + 1000}`;
      const version = args[3] || undefined;
      botManager.connect(host, port, username, version);
      return { handled: true };
    }

    case "disconnect": {
      botManager.disconnect();
      return { handled: true };
    }

    case "chat":
    case "say": {
      const message = args.join(" ");
      if (!message) {
        log("error", "Usage: chat <message>");
        return { handled: true };
      }
      botManager.chat(message);
      return { handled: true };
    }

    case "move": {
      const dir = args[0] as "forward" | "back" | "left" | "right";
      if (!["forward", "back", "left", "right"].includes(dir)) {
        log("error", "Usage: move <forward|back|left|right> [ticks]");
        return { handled: true };
      }
      const ticks = args[1] ? parseInt(args[1]) : 20;
      botManager.move(dir, ticks);
      return { handled: true };
    }

    case "walk": {
      const dir = args[0] as "forward" | "back" | "left" | "right";
      if (!["forward", "back", "left", "right"].includes(dir)) {
        log("error", "Usage: walk <forward|back|left|right>");
        return { handled: true };
      }
      botManager.walk(dir);
      return { handled: true };
    }

    case "stopwalk": {
      botManager.stopWalk();
      return { handled: true };
    }

    case "jump": {
      botManager.jump();
      return { handled: true };
    }

    case "sneak": {
      const state = args[0] !== "off";
      botManager.sneak(state);
      return { handled: true };
    }

    case "uncrouch": {
      botManager.sneak(false);
      return { handled: true };
    }

    case "look": {
      if (args.length < 2) {
        log("error", "Usage: look <yaw> <pitch>  (radians, e.g. look 0 0)");
        log("info", "Tip: use 'lookd' for degrees instead");
        return { handled: true };
      }
      botManager.look(parseFloat(args[0]), parseFloat(args[1]));
      return { handled: true };
    }

    case "lookd": {
      if (args.length < 2) {
        log("error", "Usage: lookd <yaw_degrees> <pitch_degrees>  (e.g. lookd 90 0)");
        log("info", "Yaw: 0=south, 90=west, 180=north, 270=east. Pitch: -90=up, 90=down, 0=forward");
        return { handled: true };
      }
      botManager.lookDegrees(parseFloat(args[0]), parseFloat(args[1]));
      return { handled: true };
    }

    case "attack": {
      botManager.attack();
      return { handled: true };
    }

    case "respawn": {
      botManager.respawn();
      return { handled: true };
    }

    case "players": {
      botManager.listPlayers();
      return { handled: true };
    }

    case "inv":
    case "inventory": {
      botManager.inventory();
      return { handled: true };
    }

    case "ping": {
      const host = args[0];
      if (!host) {
        log("error", "Usage: ping <host> [port]  — pings a standard Minecraft (TCP) server");
        return { handled: true };
      }
      const port = args[1] ? parseInt(args[1]) : 25565;
      log("info", `Pinging ${host}:${port}...`);
      botManager.ping(host, port);
      return { handled: true };
    }

    case "pingeagler": {
      const host = args[0];
      if (!host) {
        log("error", "Usage: pingeagler <host> [port] [ws]  — pings an Eaglercraft (WebSocket) server");
        return { handled: true };
      }
      const portCandidate = args[1];
      const portNum = portCandidate ? parseInt(portCandidate, 10) : NaN;
      const portIsValid = !isNaN(portNum) && portNum > 0 && portNum <= 65535 && /^\d+$/.test(portCandidate);
      const hasWs = args.map(a => a.toLowerCase()).includes("ws");
      const secure = !hasWs;
      const port = portIsValid ? portNum : (secure ? 443 : 80);
      log("info", `Pinging Eaglercraft server ${secure ? "wss" : "ws"}://${host}:${port}...`);
      botManager.pingEagler(host, port, secure);
      return { handled: true };
    }

    case "status": {
      const s = botManager.getStatus();
      log(
        "info",
        "Status: " +
          s.status +
          (s.host ? ` | Server: ${s.host}:${s.port}` : "") +
          (s.username ? ` | User: ${s.username}` : "") +
          (s.position
            ? ` | Pos: ${s.position.x}, ${s.position.y}, ${s.position.z}`
            : "") +
          (s.health !== undefined ? ` | HP: ${s.health}/20` : "") +
          (s.food !== undefined ? ` | Food: ${s.food}/20` : "")
      );
      return { handled: true };
    }

    // ── Skin commands ──────────────────────────────────────────────────────────
    case "skin": {
      const mcUsername = args[0];
      if (!mcUsername) {
        log("error", "Usage: skin <minecraft_username>  — fetches skin from Mojang (Java Edition)");
        return { handled: true };
      }
      botManager.setSkin(mcUsername);
      return { handled: true };
    }

    case "skinclear": {
      botManager.clearSkin();
      return { handled: true };
    }

    case "clear":
      return { handled: true };

    // ── Session auth ────────────────────────────────────────────────────────
    case "access": {
      botManager.unlock(args.join(" "));
      return { handled: true };
    }

    case "lock": {
      botManager.lock();
      return { handled: true };
    }

    // ── Hidden flood commands (require session unlock) ───────────────────────
    case "flood": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      if (args.length < 1) {
        log("error", "Usage: flood <host> [port] [count] [version] [delay_ms] [ws]");
        log("info", "  delay_ms — milliseconds between each bot joining (default: 500)");
        log("info", "  Example: flood play.example.com 443 30 1.12.2 1000");
        return { handled: true };
      }
      const host = args[0];
      const portCandidate = args[1];
      const portNum = portCandidate ? parseInt(portCandidate, 10) : NaN;
      const portIsValid = !isNaN(portNum) && portNum > 0 && portNum <= 65535 && /^\d+$/.test(portCandidate);

      let port: number;
      let count: number;
      let version: string;
      let secure: boolean;
      let delayMs: number;

      const rest = args.slice(1).map((a) => a.toLowerCase());
      const hasWs = rest.includes("ws");
      secure = !hasWs;

      if (portIsValid) {
        port = portNum;
        count = args[2] ? parseInt(args[2]) : 50;
        version = args[3] || "1.12.2";
        delayMs = args[4] && !isNaN(parseInt(args[4])) ? parseInt(args[4]) : 500;
      } else {
        port = secure ? 443 : 80;
        count = args[1] ? parseInt(args[1]) : 50;
        version = args[2] || "1.12.2";
        delayMs = args[3] && !isNaN(parseInt(args[3])) ? parseInt(args[3]) : 500;
      }

      botManager.flood(host, port, count, version, secure, delayMs);
      return { handled: true };
    }

    case "stopflood": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      botManager.stopFlood();
      return { handled: true };
    }

    case "floodspam": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      const msg = args.join(" ");
      if (!msg) {
        log("error", "Usage: floodspam <message>  — spam wut ever u want >:3");
        return { handled: true };
      }
      botManager.setFloodMessage(msg);
      return { handled: true };
    }

    case "floodmessage": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      const msg = args.join(" ");
      if (!msg) {
        log("error", "Usage: floodMessage <message>  — Sends a message once:)");
        return { handled: true };
      }
      botManager.floodMessageOnce(msg);
      return { handled: true };
    }

    case "floodsender": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      const name = args.join(" ");
      if (!name) {
        log("error", "Usage: floodsender <name>  — bots will spam 'flooded by <name>'");
        return { handled: true };
      }
      botManager.setFloodSender(name);
      return { handled: true };
    }

    case "floodproxy": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      const proxyUrl = args[0];
      if (!proxyUrl) {
        log("error", "Usage: floodproxy <socks5://host:port>  — add a proxy for flood bots");
        log("info", "Example: floodproxy socks5://1.2.3.4:1080");
        log("info", "         floodproxy socks5://user:pass@1.2.3.4:1080");
        return { handled: true };
      }
      botManager.addFloodProxy(proxyUrl);
      return { handled: true };
    }

    case "floodproxylist": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      if (args.length === 0) {
        botManager.listFloodProxies();
        return { handled: true };
      }
      botManager.setFloodProxies(args);
      return { handled: true };
    }

    case "floodproxyclear": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      botManager.clearFloodProxies();
      return { handled: true };
    }

    case "floodname": {
      if (!botManager.isFloodUnlocked()) return _unknown(cmd);
      const prefix = args[0];
      if (!prefix) {
        log("error", "Usage: floodname <prefix>  — e.g. floodname Player → bots named Player1, Player2...");
        return { handled: true };
      }
      botManager.setFloodUsername(prefix);
      return { handled: true };
    }

    default:
      return _unknown(cmd);
  }
}

function _unknown(cmd: string): CommandResult {
  const status = botManager.getStatus();
  if (status.status === "connected") {
    botManager.log("error", `Unknown command: "${cmd}". To chat, use: chat <message>  or  /command`);
  } else {
    botManager.log("error", `Unknown command: "${cmd}". Type 'help' for commands.`);
  }
  return { handled: true };
}
