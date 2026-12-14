import net from "net";
import { WebSocket } from "ws";

export interface PingResult {
  online: boolean;
  host: string;
  port: number;
  latencyMs?: number;
  motd?: string;
  players?: { online: number; max: number };
  version?: string;
  error?: string;
}

// ── VarInt helpers ────────────────────────────────────────────────────────────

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

function readVarInt(buf: Buffer, offset: number): { value: number; bytesRead: number } {
  let result = 0, shift = 0, bytesRead = 0;
  while (offset + bytesRead < buf.length) {
    const byte = buf[offset + bytesRead++];
    result |= (byte & 0x7f) << shift;
    shift += 7;
    if (!(byte & 0x80)) return { value: result, bytesRead };
    if (shift >= 35) throw new Error("VarInt too long");
  }
  return { value: 0, bytesRead: -1 };
}

function writeString(s: string): Buffer {
  const data = Buffer.from(s, "utf8");
  return Buffer.concat([encodeVarInt(data.length), data]);
}

function readString(buf: Buffer, offset: number): { value: string; bytesRead: number } {
  const lenResult = readVarInt(buf, offset);
  if (lenResult.bytesRead === -1) return { value: "", bytesRead: -1 };
  const start = offset + lenResult.bytesRead;
  const end = start + lenResult.value;
  if (buf.length < end) return { value: "", bytesRead: -1 };
  return {
    value: buf.slice(start, end).toString("utf8"),
    bytesRead: lenResult.bytesRead + lenResult.value,
  };
}

function buildPacket(id: number, payload: Buffer = Buffer.alloc(0)): Buffer {
  const idBuf = encodeVarInt(id);
  const body = Buffer.concat([idBuf, payload]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

// ── Strip Minecraft color/format codes (§X) ───────────────────────────────────
function stripFormatCodes(s: string): string {
  return s.replace(/§[0-9a-fk-or]/gi, "").trim();
}

function extractMotd(description: unknown): string {
  if (typeof description === "string") return stripFormatCodes(description);
  if (description && typeof description === "object") {
    const d = description as Record<string, unknown>;
    if (typeof d.text === "string") {
      let text = d.text as string;
      if (Array.isArray(d.extra)) {
        for (const part of d.extra as Array<{ text?: string }>) {
          if (typeof part.text === "string") text += part.text;
        }
      }
      return stripFormatCodes(text);
    }
  }
  return "";
}

// ── Standard TCP Minecraft ping ───────────────────────────────────────────────

export function pingMinecraft(host: string, port = 25565, timeoutMs = 5000): Promise<PingResult> {
  return new Promise((resolve) => {
    const done = (result: PingResult) => {
      if (!settled) { settled = true; socket.destroy(); resolve(result); }
    };
    let settled = false;
    let buf = Buffer.alloc(0);
    let gotStatus = false;
    const t0 = Date.now();

    const fail = (msg: string) =>
      done({ online: false, host, port, error: msg });

    const timer = setTimeout(() => fail("Connection timed out"), timeoutMs);

    const socket = net.createConnection({ host, port }, () => {
      // Handshake packet (state → Status = 1)
      const handshakePayload = Buffer.concat([
        encodeVarInt(0),         // packet id 0x00 inside body is handled by buildPacket
        encodeVarInt(47),        // protocol version (any)
        writeString(host),
        (() => { const b = Buffer.alloc(2); b.writeUInt16BE(port); return b; })(),
        encodeVarInt(1),         // next state = Status
      ]);
      // Re-build properly: id 0x00 + payload
      const hsBody = Buffer.concat([encodeVarInt(0x00), encodeVarInt(47), writeString(host),
        (() => { const b = Buffer.alloc(2); b.writeUInt16BE(port); return b; })(),
        encodeVarInt(1)]);
      socket.write(Buffer.concat([encodeVarInt(hsBody.length), hsBody]));

      // Status request (0x00, empty payload)
      socket.write(buildPacket(0x00));
    });

    socket.on("data", (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);

      while (true) {
        // Read packet length
        const lenResult = readVarInt(buf, 0);
        if (lenResult.bytesRead === -1) break;
        const totalLen = lenResult.bytesRead + lenResult.value;
        if (buf.length < totalLen) break;

        const pktBuf = buf.slice(lenResult.bytesRead, totalLen);
        buf = buf.slice(totalLen);

        const idResult = readVarInt(pktBuf, 0);
        if (idResult.bytesRead === -1) break;

        const pktId = idResult.value;
        const dataOffset = idResult.bytesRead;

        if (pktId === 0x00 && !gotStatus) {
          // Status response — contains JSON
          const strResult = readString(pktBuf, dataOffset);
          if (strResult.bytesRead === -1) break;
          try {
            const json = JSON.parse(strResult.value) as {
              description?: unknown;
              players?: { online: number; max: number };
              version?: { name: string };
            };
            gotStatus = true;
            clearTimeout(timer);

            // Send ping to measure latency
            const pingPayload = Buffer.alloc(8);
            pingPayload.writeBigInt64BE(BigInt(Date.now()));
            socket.write(buildPacket(0x01, pingPayload));
            const pingStart = Date.now();

            socket.once("data", () => {
              done({
                online: true,
                host,
                port,
                latencyMs: Date.now() - pingStart,
                motd: extractMotd(json.description),
                players: json.players,
                version: json.version?.name,
              });
            });
          } catch {
            fail("Failed to parse status JSON");
          }
        }
      }
    });

    socket.on("error", (err) => { clearTimeout(timer); fail(err.message); });
    socket.on("close", () => { clearTimeout(timer); if (!settled) fail("Connection closed"); });
    socket.setTimeout(timeoutMs, () => { clearTimeout(timer); fail("Socket timed out"); });
  });
}

// ── Eaglercraft WebSocket ping ────────────────────────────────────────────────

function buildVersionPacket(): Buffer {
  const brand = Buffer.from("vanilla", "ascii");
  const ver   = Buffer.from("1.12.2-1.2.8", "ascii");
  return Buffer.concat([
    Buffer.from([0x01]),
    Buffer.from([0x02]),
    Buffer.from([0x00, 0x02]),
    Buffer.from([0x00, 0x02]),
    Buffer.from([0x00, 0x03]),
    Buffer.from([0x00, 0x01]),
    Buffer.from([0x00, 0x54]),   // game protocol 340 = 1.12.2
    Buffer.from([brand.length]),
    brand,
    Buffer.from([ver.length]),
    ver,
    Buffer.from([0x00]),
    Buffer.from([0x00]),
  ]);
}

export function pingEagler(host: string, port = 443, secure = true, timeoutMs = 8000): Promise<PingResult> {
  return new Promise((resolve) => {
    let settled = false;
    const proto = secure ? "wss" : "ws";
    const url = `${proto}://${host}:${port}`;
    const t0 = Date.now();

    const done = (result: PingResult) => {
      if (!settled) {
        settled = true;
        try { ws.close(); } catch {}
        resolve(result);
      }
    };

    const timer = setTimeout(
      () => done({ online: false, host, port, error: "Connection timed out" }),
      timeoutMs
    );

    let ws: WebSocket;
    try {
      ws = new WebSocket(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Origin: "https://eaglercraft.com",
        },
        handshakeTimeout: timeoutMs,
      });
    } catch (err) {
      clearTimeout(timer);
      return resolve({
        online: false, host, port,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    ws.on("open", () => {
      ws.send(buildVersionPacket(), { binary: true });
    });

    ws.on("message", (data) => {
      clearTimeout(timer);
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
      if (buf.length > 0 && buf[0] === 0x02) {
        // SERVER_VERSION — server is online and speaking Eaglercraft
        done({
          online: true,
          host,
          port,
          latencyMs: Date.now() - t0,
          version: "Eaglercraft (1.12.2)",
        });
      } else if (buf.length > 0 && buf[0] === 0xff) {
        done({ online: false, host, port, error: "Server sent error response" });
      } else {
        // Any response = server is alive
        done({
          online: true,
          host,
          port,
          latencyMs: Date.now() - t0,
          version: "Eaglercraft",
        });
      }
    });

    ws.on("error", (err) => {
      clearTimeout(timer);
      done({ online: false, host, port, error: err.message });
    });

    ws.on("close", (code, reason) => {
      clearTimeout(timer);
      if (!settled) {
        done({
          online: false, host, port,
          error: `Closed (${code}${reason?.toString() ? ": " + reason : ""})`,
        });
      }
    });
  });
}
