//This is the proxy so don't change it, mainly because it is barely working and I don't know why or how it still is functional.
import net from "net";
import crypto from "crypto";
import { WebSocket } from "ws";
import type { Agent } from "http";
import { logger } from "../lib/logger";

/**
 * EaglerXServer handshake + game packet proxy.
 *
 * Protocol phases:
 *  1. Eaglercraft handshake over WebSocket (proprietary, before game)
 *     CLIENT_VERSION → SERVER_VERSION → CLIENT_REQUEST_LOGIN → SERVER_ALLOW_LOGIN
 *     → CLIENT_FINISH_LOGIN → SERVER_FINISH_LOGIN
 *  2. Minecraft game protocol over WebSocket
 *     Each WS binary message = one Minecraft packet without VarInt length prefix.
 *     Standard TCP (mineflayer side) uses VarInt-length-prefixed packets.
 *
 * KEY DESIGN: The Promise resolves ONLY after SERVER_FINISH_LOGIN so that
 * mineflayer is launched AFTER game packets start flowing.  This eliminates
 * the race condition where mineflayer's login-phase timeout fires before
 * Login Success arrives from the server.
 */

function readVarInt(buf: Buffer, offset: number): { value: number; bytesRead: number } {
  let result = 0;
  let shift = 0;
  let bytesRead = 0;
  while (offset + bytesRead < buf.length) {
    const byte = buf[offset + bytesRead++];
    result |= (byte & 0x7f) << shift;
    shift += 7;
    if (!(byte & 0x80)) return { value: result, bytesRead };
    if (shift >= 35) throw new Error("VarInt too long");
  }
  return { value: 0, bytesRead: -1 };
}

function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  do {
    let temp = value & 0x7f;
    value >>>= 7;
    if (value !== 0) temp |= 0x80;
    bytes.push(temp);
  } while (value !== 0);
  return Buffer.from(bytes);
}

function writeShortBE(n: number): Buffer {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n);
  return b;
}

function prefixByteLen(s: string): Buffer {
  const b = Buffer.from(s, "ascii");
  return Buffer.concat([Buffer.from([b.length]), b]);
}

/**
 * Compute offline-mode UUID (UUID v3 MD5 of "OfflinePlayer:<username>").
 * Matches the UUID eaglerxserver assigns:
 *   UUID.nameUUIDFromBytes("OfflinePlayer:".getBytes() + username.getBytes())
 */
function offlineUUID(username: string): string {
  const data = Buffer.from("OfflinePlayer:" + username, "utf8");
  const hash = crypto.createHash("md5").update(data).digest();
  // Set version = 3 (MD5 name-based)
  hash[6] = (hash[6] & 0x0f) | 0x30;
  // Set variant = RFC 4122
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = hash.toString("hex");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`;
}

/**
 * Build a synthetic MC 1.x Login Success packet (Login state, packet 0x02).
 *
 * eaglerxserver consumes the real Login Success internally and signals game-
 * start via SERVER_FINISH_LOGIN over WebSocket.  The MC Login Success packet
 * is NEVER forwarded to the WS client, so mineflayer never sees it and stays
 * stuck in Login state.  We inject a fake one so mineflayer fires the `login`
 * event and transitions to Play state before we flush the real game packets.
 *
 * Format (MC 1.8 – 1.12.2):
 *   VarInt packetLen | VarInt(0x02) | String(uuid) | String(username)
 */
function buildSyntheticLoginSuccess(username: string): Buffer {
  const uuid = offlineUUID(username);
  const uuidB = Buffer.from(uuid, "utf8");
  const nameB = Buffer.from(username, "utf8");
  const body = Buffer.concat([
    Buffer.from([0x02]),          // Login Success packet ID
    encodeVarInt(uuidB.length), uuidB,   // UUID string
    encodeVarInt(nameB.length), nameB,   // username string
  ]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

/**
 * Eaglercraft CLIENT_VERSION packet (0x01).
 *
 * IMPORTANT: The server reads `authUsername` from this packet and uses it
 * as the canonical username (pipelineData.handshakeAuthUsername). Sending
 * an empty authUsername results in username="" which fails the server's
 * USERNAME_REGEX → "Invalid Username". Must send the real username here.
 */
function buildVersionPacket(gameVersion: number, username: string): Buffer {
  const brand = "vanilla";
  const verStr = gameVersion >= 340 ? "1.12.2-1.2.8" : "1.8.8-1.2.8";
  const userBytes = Buffer.from(username, "ascii");
  return Buffer.concat([
    Buffer.from([0x01]),             // connection type = EaglercraftX 1.8
    Buffer.from([0x02]),             // eaglerLegacyProtocolVersion = 2 (v2/v3/v4/v5)
    writeShortBE(2),                 // count of supported Eagler protocol versions
    writeShortBE(2),                 // Eagler protocol v2
    writeShortBE(3),                 // Eagler protocol v3
    writeShortBE(1),                 // count of supported MC game versions
    writeShortBE(gameVersion),       // MC game version (47=1.8, 340=1.12.2)
    prefixByteLen(brand),            // [len][brand ASCII]
    prefixByteLen(verStr),           // [len][version ASCII]
    Buffer.from([0x00]),             // clientAuth = false
    Buffer.from([userBytes.length]), // authUsername length
    userBytes,                       // authUsername bytes (server uses as canonical username)
  ]);
}

/**
 * Eaglercraft CLIENT_REQUEST_LOGIN packet (0x04).
 * Format (per HandshakerV1.handleInboundRequestLogin):
 *   [0x04][1B: username len][username ASCII]
 *   [1B: requestedServer len][requestedServer ASCII]
 *   [1B: authPassword len][authPassword bytes]
 * Buffer must end exactly here (isReadable() check).
 */
function buildLoginRequestPacket(username: string): Buffer {
  const user = Buffer.from(username, "ascii");
  return Buffer.concat([
    Buffer.from([0x04]),         // packet ID = CLIENT_REQUEST_LOGIN
    Buffer.from([user.length]),  // username length (1 byte)
    user,                        // username ASCII
    Buffer.from([0x00]),         // requestedServer length = 0 (use default)
    Buffer.from([0x00]),         // authPassword length = 0 (no password)
  ]);
}

/** Eaglercraft CLIENT_FINISH_LOGIN packet (0x08) — no payload, always just this byte. */
function buildFinishLoginPacket(): Buffer {
  return Buffer.from([0x08]);
}

/**
 * Eaglercraft CLIENT_PROFILE_DATA packet (0x07).
 * Sent BEFORE CLIENT_FINISH_LOGIN to supply a custom skin texture.
 * Format: [0x07][model: 1B][16384B raw RGBA pixels of 64×64 image]
 */
function buildProfileDataPacket(skin: { model: 0 | 1; pixels: Buffer }): Buffer {
  return Buffer.concat([
    Buffer.from([0x07]),         // packet ID = CLIENT_PROFILE_DATA
    Buffer.from([skin.model]),   // 0 = classic/Steve, 1 = slim/Alex
    skin.pixels,                 // 64×64 RGBA = 16 384 bytes
  ]);
}

function toBuffer(data: Buffer | ArrayBuffer | Buffer[]): Buffer {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  return Buffer.concat(data as Buffer[]);
}

type EaglerState =
  | "connecting"
  | "awaiting_server_version"
  | "awaiting_server_allow_login"
  | "awaiting_server_finish_login"
  | "game"
  | "failed";

/**
 * Creates a local TCP proxy server for mineflayer that bridges to an
 * Eaglercraft WebSocket server.
 *
 * The returned Promise resolves ONLY after SERVER_FINISH_LOGIN so the
 * caller (mineflayer) is spawned after the game phase has started and
 * Login Success is already buffered — eliminating the login-timeout race.
 *
 * @returns { port, close } — port is the local TCP port for mineflayer.
 */
export interface SkinData {
  model: 0 | 1;  // 0 = classic/Steve, 1 = slim/Alex
  pixels: Buffer; // 64×64 RGBA = 16 384 bytes
}

export async function createEaglercraftProxy(
  wsUrl: string,
  username: string,
  version: string,
  onStatus: (msg: string) => void,
  opts?: { agent?: Agent; skin?: SkinData }
): Promise<{ port: number; close: () => void }> {
  const gameVersion = version.startsWith("1.12") ? 340 : 47;

  let eaglerState: EaglerState = "connecting";

  // Buffered incoming game packets (WS → mineflayer) received before mineflayer
  // connects. Flushed once mineflayer's TCP connection is ready.
  const incomingGameBuffer: Buffer[] = [];

  // mineflayer TCP socket (set when mineflayer connects)
  let mineflayerSocket: net.Socket | null = null;
  let mineflayerReady = false;

  // Buffer for discarding the first 2 mineflayer packets (Handshake + Login Start)
  let tcpDiscardBuf = Buffer.alloc(0);
  let packetsToDiscard = 2;

  // Reassembly buffer for mineflayer → WS packet framing
  let mcForwardBuf = Buffer.alloc(0);

  // TCP server for mineflayer (started immediately to grab a port; mineflayer
  // is only launched after the Eaglercraft handshake resolves the Promise)
  let tcpServer: net.Server;

  // Promise callbacks — resolved after SERVER_FINISH_LOGIN
  let resolveReady: ((result: { port: number; close: () => void }) => void) | null = null;
  let rejectReady: ((err: Error) => void) | null = null;

  // ── WebSocket connection ────────────────────────────────────────────────────
  let ws: WebSocket;
  try {
    ws = new WebSocket(wsUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Origin: "https://eaglercraft.com",
      },
      handshakeTimeout: 15000,
      followRedirects: true,
      ...(opts?.agent ? { agent: opts.agent } : {}),
    });
  } catch (err) {
    throw new Error(
      `Failed to create WebSocket: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // ── WS → mineflayer ─────────────────────────────────────────────────────────
  // WS game message = [VarInt:pktId][data]  (no length prefix)
  // mineflayer TCP  = [VarInt:len][VarInt:pktId][data]
  function forwardToMineflayer(wsMsg: Buffer) {
    const withLen = Buffer.concat([encodeVarInt(wsMsg.length), wsMsg]);
    if (mineflayerSocket && !mineflayerSocket.destroyed) {
      mineflayerSocket.write(withLen);
    }
  }

  // ── mineflayer → WS ─────────────────────────────────────────────────────────
  // Parse length-prefixed TCP stream into individual packets, send each body
  // as a WS binary frame (no length prefix).
  function forwardToWS(chunk: Buffer) {
    mcForwardBuf = Buffer.concat([mcForwardBuf, chunk]);
    while (mcForwardBuf.length > 0) {
      const { value: pktLen, bytesRead } = readVarInt(mcForwardBuf, 0);
      if (bytesRead === -1) break;
      if (mcForwardBuf.length < bytesRead + pktLen) break;

      const pktBody = mcForwardBuf.slice(bytesRead, bytesRead + pktLen);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(pktBody, { binary: true });
      }
      mcForwardBuf = mcForwardBuf.slice(bytesRead + pktLen);
    }
  }

  function flushGameBuffer() {
    // eaglerxserver never forwards the MC Login Success packet over WebSocket —
    // it consumes it internally and signals completion via SERVER_FINISH_LOGIN.
    // mineflayer stays in Login state waiting for Login Success and never fires
    // the `login` event.  Inject a synthetic Login Success so mineflayer
    // transitions to Play state before the real game packets arrive.
    if (mineflayerSocket && !mineflayerSocket.destroyed) {
      const loginSuccess = buildSyntheticLoginSuccess(username);
      onStatus(`Injecting synthetic Login Success (uuid=${offlineUUID(username)}, user="${username}")`);
      mineflayerSocket.write(loginSuccess);
    }
    for (const buf of incomingGameBuffer) {
      forwardToMineflayer(buf);
    }
    incomingGameBuffer.length = 0;
  }

  // ── Eaglercraft handshake FSM ────────────────────────────────────────────────
  function handleHandshake(msg: Buffer) {
    if (msg.length === 0) return;
    const pktId = msg[0];

    if (eaglerState === "awaiting_server_version") {
      if (pktId === 0x02) {
        // SERVER_VERSION — parse selected eagler/game protocol for logging
        let eaglerProto = "?", gameProto = "?";
        if (msg.length >= 5) {
          eaglerProto = String(msg.readUInt16BE(1));
          gameProto   = String(msg.readUInt16BE(3));
        }
        onStatus(
          `Eagler: SERVER_VERSION (eaglerProto=${eaglerProto} gameProto=${gameProto})` +
          ` → sending CLIENT_REQUEST_LOGIN as "${username}"`
        );
        ws.send(buildLoginRequestPacket(username), { binary: true });
        eaglerState = "awaiting_server_allow_login";
      } else if (pktId === 0x03) {
        onStatus("Eagler: VERSION_MISMATCH — server rejected our protocol version");
        eaglerState = "failed";
        ws.close();
        rejectReady?.(new Error("Eaglercraft version mismatch"));
      } else if (pktId === 0xff) {
        reportError(msg, true);
      }
    } else if (eaglerState === "awaiting_server_allow_login") {
      if (pktId === 0x05) {
        if (opts?.skin && opts.skin.pixels.length === 16384) {
          onStatus("Eagler: SERVER_ALLOW_LOGIN → sending CLIENT_PROFILE_DATA (custom skin) then CLIENT_FINISH_LOGIN");
          ws.send(buildProfileDataPacket(opts.skin), { binary: true });
        } else {
          onStatus("Eagler: SERVER_ALLOW_LOGIN → sending CLIENT_FINISH_LOGIN");
        }
        ws.send(buildFinishLoginPacket(), { binary: true });
        eaglerState = "awaiting_server_finish_login";
      } else if (pktId === 0x06) {
        const reason = decodeErrorMsg(msg);
        onStatus(`Eagler: SERVER_DENY_LOGIN — ${reason}`);
        eaglerState = "failed";
        ws.close();
        rejectReady?.(new Error(`Login denied: ${reason}`));
      } else if (pktId === 0xff) {
        reportError(msg, true);
      }
    } else if (eaglerState === "awaiting_server_finish_login") {
      if (pktId === 0x09) {
        // SERVER_FINISH_LOGIN — Eaglercraft handshake complete, game phase begins
        eaglerState = "game";
        onStatus(
          "Eagler: SERVER_FINISH_LOGIN ✓ — game phase active. " +
          "Launching mineflayer now (Login Success is incoming)..."
        );
        // Resolve the outer Promise so the manager can now start mineflayer.
        // Any game packets that arrive between now and when mineflayer connects
        // will be buffered in incomingGameBuffer.
        if (resolveReady) {
          const resolve = resolveReady;
          resolveReady = null;
          resolve({
            port: (tcpServer.address() as net.AddressInfo).port,
            close: () => {
              tcpServer.close();
              try { ws.close(); } catch {}
            },
          });
        }
      } else if (pktId === 0xff) {
        reportError(msg, true);
      }
    }
  }

  function decodeErrorMsg(msg: Buffer): string {
    // eaglerxserver v3+ uses 2-byte short length for error messages when
    // canSendV3Kick=true. Try 2-byte short first, fall back to 1-byte.
    if (msg.length > 4) {
      const len16 = (msg[2] << 8) | msg[3];
      if (len16 > 0 && msg.length >= 4 + len16) {
        return msg.slice(4, 4 + len16).toString("utf8");
      }
    }
    if (msg.length > 3 && msg[2] > 0 && msg.length >= 3 + msg[2]) {
      return msg.slice(3, 3 + msg[2]).toString("utf8");
    }
    return `(code ${msg[1] ?? "?"})`;
  }

  function reportError(msg: Buffer, reject = false) {
    const text = `Eagler server error (code=${msg[1] ?? "?"}): ${decodeErrorMsg(msg)}`;
    onStatus(text);
    eaglerState = "failed";
    ws.close();
    if (reject) {
      rejectReady?.(new Error(text));
      rejectReady = null;
    }
  }

  // ── WebSocket events ─────────────────────────────────────────────────────────
  ws.on("open", () => {
    onStatus(`WS connected to ${wsUrl} — sending CLIENT_VERSION (MC v${gameVersion}, user="${username}")`);
    ws.send(buildVersionPacket(gameVersion, username), { binary: true });
    eaglerState = "awaiting_server_version";
  });

  ws.on("message", (data) => {
    const msg = toBuffer(data);

    if (eaglerState !== "game") {
      handleHandshake(msg);
      return;
    }

    // Game phase: buffer or forward to mineflayer
    if (mineflayerReady && mineflayerSocket && !mineflayerSocket.destroyed) {
      forwardToMineflayer(msg);
    } else {
      incomingGameBuffer.push(msg);
    }
  });

  ws.on("error", (err) => {
    onStatus(`WS error: ${err.message}`);
    if (mineflayerSocket && !mineflayerSocket.destroyed) mineflayerSocket.destroy();
    rejectReady?.(err);
    rejectReady = null;
  });

  ws.on("close", (code, reason) => {
    const msg = `WS closed (${code}: ${reason?.toString() || "no reason"})`;
    onStatus(msg);
    if (mineflayerSocket && !mineflayerSocket.destroyed) mineflayerSocket.destroy();
    rejectReady?.(new Error(msg));
    rejectReady = null;
  });

  // ── TCP server for mineflayer ─────────────────────────────────────────────────
  // Started immediately (so we hold a port), but mineflayer is only launched
  // after the Eaglercraft handshake resolves the outer Promise.
  return new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;

    tcpServer = net.createServer((socket) => {
      if (mineflayerSocket) {
        socket.destroy();
        return;
      }
      mineflayerSocket = socket;
      onStatus("mineflayer TCP connected to proxy");

      socket.on("data", (chunk: Buffer) => {
        if (packetsToDiscard > 0) {
          // Accumulate and discard mineflayer's Handshake + Login Start packets
          // (already handled by the Eaglercraft handshake)
          tcpDiscardBuf = Buffer.concat([tcpDiscardBuf, chunk]);

          while (packetsToDiscard > 0 && tcpDiscardBuf.length > 0) {
            const { value: pktLen, bytesRead } = readVarInt(tcpDiscardBuf, 0);
            if (bytesRead === -1) break;
            if (tcpDiscardBuf.length < bytesRead + pktLen) break;
            onStatus(`Discarding MC startup packet (len=${pktLen})`);
            tcpDiscardBuf = tcpDiscardBuf.slice(bytesRead + pktLen);
            packetsToDiscard--;
          }

          if (packetsToDiscard === 0) {
            mineflayerReady = true;
            onStatus(
              "mineflayer ready — flushing buffered game packets " +
              `(${incomingGameBuffer.length} buffered)`
            );

            // Flush game packets buffered during Eaglercraft handshake.
            // Login Success should be in here, triggering mineflayer's login event.
            if (eaglerState === "game") flushGameBuffer();

            // Forward any bytes that arrived alongside or after Login Start
            if (tcpDiscardBuf.length > 0) {
              forwardToWS(tcpDiscardBuf);
              tcpDiscardBuf = Buffer.alloc(0);
            }
          }
        } else {
          // Steady-state: forward mineflayer → WS
          if (eaglerState === "game" && ws.readyState === WebSocket.OPEN) {
            forwardToWS(chunk);
          }
        }
      });

      socket.on("error", (err) => {
        onStatus(`mineflayer socket error: ${err.message}`);
        try { ws.close(); } catch {}
      });

      socket.on("close", () => {
        mineflayerSocket = null;
        mineflayerReady = false;
        try { ws.close(); } catch {}
      });

      socket.on("end", () => {
        try { ws.close(); } catch {}
      });
    });

    tcpServer.listen(0, "127.0.0.1", () => {
      const addr = tcpServer.address() as net.AddressInfo;
      logger.info({ port: addr.port, wsUrl }, "Eaglercraft proxy TCP listening — waiting for handshake");
      onStatus(`Proxy TCP ready on port ${addr.port} — running Eaglercraft handshake...`);
    });

    tcpServer.on("error", reject);
  });
}
