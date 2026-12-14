//This is one of the most important files in the project, DM me on discord if you want to change it and I'll help you out. My Discord is Dream_XD.1.
import mineflayer, { type Bot, type BotOptions } from "mineflayer";
import { WebSocket } from "ws";
import { SocksProxyAgent } from "socks-proxy-agent";
import { SocksClient, type SocksProxy } from "socks";
import { PNG } from "pngjs";
import { logger } from "../lib/logger";
import { createEaglercraftProxy, type SkinData } from "./eagler-proxy";
import { pingMinecraft, pingEagler } from "./ping";

export type BotStatus = "disconnected" | "connecting" | "connected" | "error";

export interface BotState {
  status: BotStatus;
  host?: string;
  port?: number;
  username?: string;
  position?: { x: number; y: number; z: number };
  health?: number;
  food?: number;
  players?: string[];
  proxyEnabled?: boolean;
}

function parseSocksProxyUrl(proxyUrl: string): SocksProxy {
  let url: URL;
  try {
    url = new URL(proxyUrl);
  } catch {
    throw new Error("Enter a valid SOCKS5 proxy URL.");
  }

  if (!["socks5:", "socks5h:"].includes(url.protocol) || !url.hostname) {
    throw new Error("Proxy must use socks5:// or socks5h:// and include a host.");
  }
  if (!["", "/"].includes(url.pathname) || url.search || url.hash) {
    throw new Error("Proxy URL cannot include a path, query, or fragment.");
  }

  const port = url.port ? Number(url.port) : 1080;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Proxy port must be between 1 and 65535.");
  }

  const username = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  return {
    host: url.hostname,
    port,
    type: 5,
    ...(username || password ? { userId: username, password } : {}),
  };
}

interface FloodBot {
  proxy: { port: number; close: () => void } | null;
  bot: Bot | null;
  spamInterval: ReturnType<typeof setInterval> | null;
  moveInterval: ReturnType<typeof setInterval> | null;
}

export class BotManager {
  private bot: Bot | null = null;
  private sockets: Set<WebSocket> = new Set();
  private state: BotState = { status: "disconnected" };
  private proxyClose: (() => void) | null = null;

  // Walk state
  private walkInterval: ReturnType<typeof setInterval> | null = null;
  private walkDir: string | null = null;

  // Skin
  private pendingSkin: SkinData | null = null;

  private floodBots: FloodBot[] = [];
  private floodActive = false;
  private floodMessage = "Twinky";
  private floodUnlocked = false;
  private floodProxies: string[] = [];   // SOCKS5 proxy URLs, e.g. socks5://host:port
  private floodProxyIdx = 0;
  private floodUsernamePrefix = "Cleverbot"; // prefix for flood bot names

  // Decoded at runtime so the key never appears as a plaintext literal
  private static readonly _k = Buffer.from("RHJlYW1fWEQ=", "base64").toString();

  unlock(key: string): boolean {
    if (key === BotManager._k) {
      this.floodUnlocked = true;
      this.log("success", "Floodr mode on >:3 ");
      return true;
    }
    this.log("error", "Incorrect 3:<.");
    return false;
  }

  lock() {
    this.floodUnlocked = false;
    this.log("info", "Floodr off >:3");
  }

  isFloodUnlocked(): boolean {
    return this.floodUnlocked;
  }

  addSocket(ws: WebSocket) {
    this.sockets.add(ws);
    this.sendToSocket(ws, { type: "state", data: this.state });
    this.sendToSocket(ws, {
      type: "log",
      level: "info",
      message: "Welcome to tha MAINFRAME, the Eagleer developer shell. If you got here by mistake, close this tab. Type help for commands. Made by Dream_XD btw so I'm not a skid. Im looking at you Twin."
    });
  }

  removeSocket(ws: WebSocket) {
    this.sockets.delete(ws);
  }

  broadcast(msg: object) {
    const raw = JSON.stringify(msg);
    for (const ws of this.sockets) {
      if (ws.readyState === ws.OPEN) {
        ws.send(raw);
      }
    }
  }

  private sendToSocket(ws: WebSocket, msg: object) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  log(level: "info" | "warn" | "error" | "success", message: string) {
    this.broadcast({ type: "log", level, message });
    logger.info({ level }, message);
  }

  private updateState(patch: Partial<BotState>) {
    this.state = { ...this.state, ...patch };
    this.broadcast({ type: "state", data: this.state });
  }

  connect(host: string, port: number, username: string, version?: string, proxyUrl?: string) {
    if (this.bot) {
      this.log("warn", "Already connected. Disconnect first with 'jew' >:3 jk its 'disconnect' .");
      return;
    }

    let proxy: SocksProxy | undefined;
    try {
      if (proxyUrl) proxy = parseSocksProxyUrl(proxyUrl);
    } catch (err) {
      this.log("error", err instanceof Error ? err.message : "Invalid SOCKS5 proxy URL.");
      this.updateState({ status: "error", proxyEnabled: false });
      return;
    }

    this.log("info", `Connecting to ${host}:${port} as ${username}...`);
    if (proxy) this.log("info", "Routing this connection through a SOCKS5 proxy.");
    this.updateState({ status: "connecting", host, port, username, proxyEnabled: Boolean(proxy) });

    try {
      const options: BotOptions = {
        host,
        port,
        username,
        version: version || undefined,
        auth: "offline",
      };

      if (proxy) {
        options.connect = (client) => {
          void SocksClient.createConnection({
            proxy,
            command: "connect",
            destination: { host, port },
            timeout: 10000,
          })
            .then(({ socket }) => {
              client.setSocket(socket);
              client.emit("connect");
            })
            .catch((err: Error) => {
              client.emit(
                "error",
                new Error(
                  proxy
                    ? "SOCKS5 proxy connection failed. Check its host, port, and credentials."
                    : err.message,
                ),
              );
            });
        };
      }

      this.bot = mineflayer.createBot(options);
      this.attachBotEvents();
    } catch (err) {
      this.log(
        "error",
        `Failed to connect: ${err instanceof Error ? err.message : String(err)}`
      );
      this.updateState({ status: "error", proxyEnabled: false });
      this.bot = null;
    }
  }

  private attachBotEvents() {
    if (!this.bot) return;

    this.bot.on("login", () => {
      this.log("success", `Logged in as ${this.bot!.username}`);
      this.updateState({ status: "connected", username: this.bot!.username });
    });

    this.bot.on("spawn", () => {
      this.log("info", "Spawned in world.");
      this.refreshState();
    });

    this.bot.on("chat", (username: string, message: string) => {
      this.log("info", `<${username}> ${message}`);
    });

    this.bot.on("whisper", (username: string, message: string) => {
      this.log("info", `[Whisper] ${username}: ${message}`);
    });

    this.bot.on("health", () => {
      this.updateState({
        health: this.bot!.health,
        food: this.bot!.food,
      });
    });

    this.bot.on("move", () => {
      const pos = this.bot!.entity?.position;
      if (pos) {
        this.updateState({
          position: {
            x: Math.round(pos.x * 10) / 10,
            y: Math.round(pos.y * 10) / 10,
            z: Math.round(pos.z * 10) / 10,
          },
        });
      }
    });

    this.bot.on("playerJoined", (player: { username: string }) => {
      this.log("info", `${player.username} joined the game`);
      this.refreshPlayers();
    });

    this.bot.on("playerLeft", (player: { username: string }) => {
      this.log("info", `${player.username} left the game`);
      this.refreshPlayers();
    });

    this.bot.on("kicked", (reason: string) => {
      this.log("error", `Kicked: ${reason}`);
      this.disconnect(false);
    });

    this.bot.on("error", (err: Error) => {
      this.log("error", `Error: ${err.message}`);
      this.updateState({ status: "error", proxyEnabled: false });
      if (this.proxyClose) { this.proxyClose(); this.proxyClose = null; }
      this.bot = null;
    });

    this.bot.on("end", (reason: string) => {
      this.log("warn", `Disconnected: ${reason || "connection ended"}`);
      this.stopWalk();
      this.updateState({ status: "disconnected", proxyEnabled: false });
      if (this.proxyClose) { this.proxyClose(); this.proxyClose = null; }
      this.bot = null;
    });
  }

  private refreshState() {
    if (!this.bot) return;
    const pos = this.bot.entity?.position;
    this.updateState({
      health: this.bot.health,
      food: this.bot.food,
      position: pos
        ? {
            x: Math.round(pos.x * 10) / 10,
            y: Math.round(pos.y * 10) / 10,
            z: Math.round(pos.z * 10) / 10,
          }
        : undefined,
    });
    this.refreshPlayers();
  }

  private refreshPlayers() {
    if (!this.bot) return;
    const players = Object.keys(this.bot.players || {});
    this.updateState({ players });
  }

  async connectEagler(
    host: string,
    wsPort: number,
    username: string,
    version = "1.12.2",
    secure = true,
    proxyUrl?: string,
  ) {
    if (this.bot) {
      this.log("warn", "Already connected. Disconnect first.");
      return;
    }

    if (!host || isNaN(wsPort) || wsPort <= 0 || wsPort > 65535) {
      this.log("error", `Invalid host or port. Got host="${host}" port="${wsPort}"`);
      this.log("info", "Usage: connect-eagler <host> [port] [username] [version]");
      this.log("info", "Example: connect-eagler play.monacoeducation.info 8081 MyBot 1.12.2");
      return;
    }

    const proto = secure ? "wss" : "ws";
    const wsUrl = `${proto}://${host}:${wsPort}`;
    if (proxyUrl) {
      try {
        parseSocksProxyUrl(proxyUrl);
      } catch (err) {
        this.log("error", err instanceof Error ? err.message : "Invalid SOCKS5 proxy URL.");
        this.updateState({ status: "error", proxyEnabled: false });
        return;
      }
    }

    this.log("info", `Connecting to Eaglercraft server at ${wsUrl} as ${username} (v${version})...`);
    if (proxyUrl) this.log("info", "Routing this connection through a SOCKS5 proxy.");
    if (this.pendingSkin) this.log("info", "Custom skin will be applied.");
    this.updateState({ status: "connecting", host, port: wsPort, username, proxyEnabled: Boolean(proxyUrl) });

    let proxyPort: number;
    try {
      const proxy = await createEaglercraftProxy(wsUrl, username, version, (msg) => {
        this.log("info", `[proxy] ${msg}`);
      }, {
        skin: this.pendingSkin ?? undefined,
        agent: proxyUrl ? new SocksProxyAgent(proxyUrl) : undefined,
      });
      proxyPort = proxy.port;
      this.proxyClose = proxy.close;
      this.log("info", `Proxy ready on port ${proxyPort}, launching mineflayer bot...`);
    } catch (err) {
      this.log(
        "error",
        proxyUrl
          ? "Failed to connect through SOCKS5. Check the proxy host, port, credentials, and server address."
          : `Failed to start proxy: ${err instanceof Error ? err.message : String(err)}`,
      );
      this.updateState({ status: "error", proxyEnabled: false });
      return;
    }

    try {
      this.bot = mineflayer.createBot({
        host: "127.0.0.1",
        port: proxyPort,
        username,
        version,
        auth: "offline",
        checkTimeoutInterval: 30000,
      });

      this.attachBotEvents();
    } catch (err) {
      this.log("error", `Failed to create bot: ${err instanceof Error ? err.message : String(err)}`);
      this.updateState({ status: "error" });
      if (this.proxyClose) { this.proxyClose(); this.proxyClose = null; }
      this.bot = null;
    }
  }

  disconnect(log = true) {
    if (!this.bot) {
      if (log) this.log("warn", "Not connected.");
      if (this.proxyClose) { this.proxyClose(); this.proxyClose = null; }
      return;
    }
    this.stopWalk();
    try {
      this.bot.quit();
    } catch {}
    this.bot = null;
    if (this.proxyClose) { this.proxyClose(); this.proxyClose = null; }
    this.updateState({
      status: "disconnected",
      proxyEnabled: false,
      position: undefined,
      health: undefined,
      food: undefined,
      players: undefined,
    });
    if (log) this.log("info", "Disconnected.");
  }

  chat(message: string) {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.chat(message);
    this.log("info", `[You] ${message}`);
  }

  move(direction: "forward" | "back" | "left" | "right", ticks = 20) {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.setControlState(direction, true);
    setTimeout(() => {
      this.bot?.setControlState(direction, false);
    }, ticks * 50);
    this.log("info", `Moving ${direction} for ${ticks} ticks...`);
  }

  walk(direction: "forward" | "back" | "left" | "right") {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.stopWalk();
    this.walkDir = direction;
    this.bot.setControlState(direction, true);
    this.log("info", `Walking ${direction}... (use 'stopwalk' to stop)`);
  }

  stopWalk() {
    if (this.walkDir && this.bot) {
      try {
        this.bot.setControlState(this.walkDir as "forward" | "back" | "left" | "right", false);
      } catch {}
    }
    if (this.walkInterval) { clearInterval(this.walkInterval); this.walkInterval = null; }
    if (this.walkDir) {
      this.walkDir = null;
      this.log("info", "Stopped walking.");
    }
  }

  jump() {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.setControlState("jump", true);
    setTimeout(() => {
      this.bot?.setControlState("jump", false);
    }, 300);
    this.log("info", "Jumping...");
  }

  sneak(state: boolean) {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.setControlState("sneak", state);
    this.log("info", state ? "Sneaking..." : "Stopped sneaking.");
  }

  look(yaw: number, pitch: number) {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.look(yaw, pitch, true);
    this.log("info", `Looking at yaw=${yaw.toFixed(3)} pitch=${pitch.toFixed(3)}`);
  }

  lookDegrees(yawDeg: number, pitchDeg: number) {
    const toRad = (d: number) => (d * Math.PI) / 180;
    this.look(toRad(yawDeg), toRad(pitchDeg));
  }

  attack() {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    const entity = this.bot.nearestEntity((e) => e.type === "mob" || e.type === "player");
    if (!entity) {
      this.log("warn", "No nearby entity to attack.");
      return;
    }
    this.bot.attack(entity);
    this.log("info", `Attacked ${entity.displayName || entity.name || entity.type}`);
  }

  respawn() {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    this.bot.respawn();
    this.log("info", "Respawning...");
  }

  listPlayers() {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    const players = Object.keys(this.bot.players || {});
    if (players.length === 0) {
      this.log("info", "No players online.");
    } else {
      this.log(
        "info",
        `Players online (${players.length}): ${players.join(", ")}`
      );
    }
  }

  inventory() {
    if (!this.bot || this.state.status !== "connected") {
      this.log("error", "Not connected to a server.");
      return;
    }
    const items = this.bot.inventory.items();
    if (items.length === 0) {
      this.log("info", "Inventory is empty.");
    } else {
      const list = items.map((i) => `${i.name} x${i.count}`).join(", ");
      this.log("info", `Inventory: ${list}`);
    }
  }

  getStatus(): BotState {
    return this.state;
  }

  // ── Server ping ───────────────────────────────────────────────────────────

  async ping(host: string, port = 25565) {
    const r = await pingMinecraft(host, port);
    if (!r.online) {
      this.log("error", `✗ ${host}:${port} is OFFLINE — ${r.error ?? "no response"}`);
      return;
    }
    const motd = r.motd ? `  MOTD: ${r.motd}` : "";
    const players = r.players ? `  Players: ${r.players.online}/${r.players.max}` : "";
    const version = r.version ? `  Version: ${r.version}` : "";
    const ping = r.latencyMs !== undefined ? `  Latency: ${r.latencyMs}ms` : "";
    this.log("success", `✓ ${host}:${port} is ONLINE`);
    if (version) this.log("info", version);
    if (motd)    this.log("info", motd);
    if (players) this.log("info", players);
    if (ping)    this.log("info", ping);
  }

  async pingEagler(host: string, port = 443, secure = true) {
    const r = await pingEagler(host, port, secure);
    const proto = secure ? "wss" : "ws";
    if (!r.online) {
      this.log("error", `✗ ${proto}://${host}:${port} is OFFLINE — ${r.error ?? "no response"}`);
      return;
    }
    const version = r.version ? `  Version: ${r.version}` : "";
    const ping = r.latencyMs !== undefined ? `  Latency: ${r.latencyMs}ms` : "";
    this.log("success", `✓ ${proto}://${host}:${port} is ONLINE`);
    if (version) this.log("info", version);
    if (ping)    this.log("info", ping);
  }

  // ── Skin ───────────────────────────────────────────────────────────────────

  async setSkin(mcUsername: string) {
    this.log("info", `Fetching skin for "${mcUsername}" from Mojang...`);
    try {
      // 1. UUID lookup
      const profileRes = await fetch(
        `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(mcUsername)}`
      );
      if (!profileRes.ok) {
        this.log("error", `Mojang API error (${profileRes.status}). Is "${mcUsername}" a valid Java Edition username?`);
        return;
      }
      const profile = (await profileRes.json()) as { id: string; name: string };

      // 2. Skin URL from textures
      const sessionRes = await fetch(
        `https://sessionserver.mojang.com/session/minecraft/profile/${profile.id}`
      );
      if (!sessionRes.ok) {
        this.log("error", `Session server error (${sessionRes.status}).`);
        return;
      }
      const session = (await sessionRes.json()) as {
        properties: Array<{ name: string; value: string }>;
      };
      const texProp = session.properties.find((p) => p.name === "textures");
      if (!texProp) {
        this.log("error", "No texture data found in profile.");
        return;
      }
      const textures = JSON.parse(Buffer.from(texProp.value, "base64").toString("utf8")) as {
        textures: {
          SKIN?: { url: string; metadata?: { model?: string } };
        };
      };
      const skinUrl = textures.textures.SKIN?.url;
      const isSlim = textures.textures.SKIN?.metadata?.model === "slim";
      if (!skinUrl) {
        this.log("error", "No skin URL found (player may use the default skin).");
        return;
      }

      // 3. Fetch the PNG
      this.log("info", `Downloading skin texture from ${skinUrl}...`);
      const imgRes = await fetch(skinUrl);
      if (!imgRes.ok) {
        this.log("error", `Failed to download skin PNG (${imgRes.status}).`);
        return;
      }
      const imgBuf = Buffer.from(await imgRes.arrayBuffer());

      // 4. Decode PNG → raw 64×64 RGBA
      const png = PNG.sync.read(imgBuf);
      if (png.width !== 64 || png.height !== 64) {
        this.log("warn", `Unexpected skin size ${png.width}×${png.height}, expected 64×64. Skin may look wrong.`);
      }
      const pixelBuf = Buffer.alloc(16384);
      png.data.copy(pixelBuf, 0, 0, Math.min(png.data.length, 16384));

      this.pendingSkin = { model: isSlim ? 1 : 0, pixels: pixelBuf };
      this.log(
        "success",
        `Skin set to ${profile.name} (${isSlim ? "slim/Alex" : "classic/Steve"} model). ` +
          "It will be applied on the next connect-eagler."
      );
    } catch (err) {
      this.log("error", `Skin fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  clearSkin() {
    this.pendingSkin = null;
    this.log("info", "Skin cleared. Default skin will be used on next connect.");
  }

  // ── Flood ─────────────────────────────────────────────────────────────────

  setFloodUsername(prefix: string) {
    this.floodUsernamePrefix = prefix;
    this.log("success", `Flood username prefix set to: "${prefix}" (bots will be named ${prefix}1, ${prefix}2, ...)`);
  }

  setFloodProxies(proxies: string[]) {
    this.floodProxies = proxies;
    this.floodProxyIdx = 0;
    this.log("info", `Flood proxy list set (${proxies.length} proxies).`);
  }

  addFloodProxy(proxyUrl: string) {
    this.floodProxies.push(proxyUrl);
    this.log("success", `Added flood proxy: ${proxyUrl} (total: ${this.floodProxies.length})`);
  }

  clearFloodProxies() {
    this.floodProxies = [];
    this.floodProxyIdx = 0;
    this.log("info", "Flood proxy list cleared. Bots will connect directly.");
  }

  listFloodProxies() {
    if (this.floodProxies.length === 0) {
      this.log("info", "No flood proxies set. Bots connect directly.");
    } else {
      this.log("info", `Flood proxies (${this.floodProxies.length}):`);
      this.floodProxies.forEach((p, i) => this.log("info", `  [${i}] ${p}`));
    }
  }

  private nextFloodAgent() {
    if (this.floodProxies.length === 0) return undefined;
    const url = this.floodProxies[this.floodProxyIdx % this.floodProxies.length];
    this.floodProxyIdx++;
    try {
      return new SocksProxyAgent(url);
    } catch {
      this.log("warn", `Invalid proxy URL: ${url}`);
      return undefined;
    }
  }

  async flood(host: string, wsPort: number, count: number, version = "1.12.2", secure = true, delayMs = 500) {
    if (this.floodActive) {
      this.log("warn", "Use stopflood first.");
      return;
    }
    this.floodActive = true;
    const proto = secure ? "wss" : "ws";
    const wsUrl = `${proto}://${host}:${wsPort}`;
    const proxyNote = this.floodProxies.length > 0
      ? ` via ${this.floodProxies.length} proxy(ies)`
      : " (no proxy)";
    this.log("warn", `▶ FLOOD — Sending ${count} bots → ${wsUrl}${proxyNote} (${delayMs}ms delay each)`);

    for (let i = 1; i <= count; i++) {
      if (!this.floodActive) break;
      const username = `${this.floodUsernamePrefix}${i}`;
      setTimeout(() => {
        this._connectFloodBot(wsUrl, username, version, i);
      }, (i - 1) * delayMs);
    }
  }

  private async _connectFloodBot(wsUrl: string, username: string, version: string, idx: number) {
    if (!this.floodActive) return;

    const entry: FloodBot = { proxy: null, bot: null, spamInterval: null, moveInterval: null };
    this.floodBots.push(entry);

    const agent = this.nextFloodAgent();

    // Each bot runs in a circle by holding forward while slowly rotating yaw
    const startCircleMovement = (bot: Bot) => {
      if (entry.moveInterval) return;
      let yaw = Math.random() * Math.PI * 2; // random starting direction per bot
      try { bot.setControlState("forward", true); } catch {}
      entry.moveInterval = setInterval(() => {
        if (!this.floodActive) return;
        yaw = (yaw + 0.08) % (Math.PI * 2); // ~full rotation every ~78 ticks = ~7.8 s
        try { bot.look(yaw, 0, true); } catch {}
      }, 100);
    };

    try {
      const proxy = await createEaglercraftProxy(wsUrl, username, version, () => {}, { agent });
      if (!this.floodActive) { proxy.close(); return; }
      entry.proxy = proxy;

      const bot = mineflayer.createBot({
        host: "127.0.0.1",
        port: proxy.port,
        username,
        version,
        auth: "offline",
        checkTimeoutInterval: 60000,
      });
      entry.bot = bot;

      bot.once("login", () => {
        this.log("info", `[flood] ${username} connected`);
        // Register after 3 s
        setTimeout(() => {
          try { bot.chat("/register 1234567 1234567"); } catch {}
          // Login 2 s after register
          setTimeout(() => {
            try { bot.chat("/login 1234567"); } catch {}
            // Start spam + movement 2 s after login
            setTimeout(() => {
              entry.spamInterval = setInterval(() => {
                try { bot.chat(this.floodMessage); } catch {}
              }, 800);
              startCircleMovement(bot);
            }, 2000);
          }, 2000);
        }, 3000);
      });

      // Auto-respawn when the bot dies
      bot.on("death", () => {
        setTimeout(() => { try { bot.respawn(); } catch {} }, 500);
      });

      // Also start movement again after each spawn (covers respawns)
      bot.on("spawn", () => {
        startCircleMovement(bot);
      });

      const cleanup = () => this._cleanupFloodBot(entry);
      bot.on("error", cleanup);
      bot.on("end", cleanup);
      bot.on("kicked", cleanup);
    } catch {
      this.log("warn", `[flood] ${username} failed to connect`);
    }
  }

  private _cleanupFloodBot(entry: FloodBot) {
    if (entry.spamInterval) { clearInterval(entry.spamInterval); entry.spamInterval = null; }
    if (entry.moveInterval) { clearInterval(entry.moveInterval); entry.moveInterval = null; }
    try { entry.bot?.quit(); } catch {}
    try { entry.proxy?.close(); } catch {}
    entry.bot = null;
    entry.proxy = null;
  }

  floodMessageOnce(msg: string) {
    let sent = 0;
    for (const entry of this.floodBots) {
      if (entry.bot) {
        try { entry.bot.chat(msg); sent++; } catch {}
      }
    }
    this.log("info", `Sent ${msg} once`);
  }

  setFloodMessage(msg: string) {
    this.floodMessage = msg;
    this.log("info", `Flood spam message set to: "${msg}"`);
  }

  setFloodSender(name: string) {
    this.floodMessage = `flooded by ${name}`;
    this.log("info", `Flood sender set — bots will spam: "flooded by ${name}"`);
  }

  stopFlood() {
    if (!this.floodActive && this.floodBots.length === 0) {
      this.log("warn", "make the flood looser");
      return;
    }
    this.floodActive = false;
    this.log("warn", `Stopping flood — disconnecting ${this.floodBots.length} bots...`);
    for (const entry of this.floodBots) {
      this._cleanupFloodBot(entry);
    }
    this.floodBots = [];
    this.log("info", "Flood stopped.");
  }
}
export const botManager = new BotManager();
