import { useState } from "react";

interface PingPageProps {
  onBack: () => void;
}

interface PingResult {
  host: string;
  port: number;
  type: "java" | "eagler";
  status: "checking" | "online" | "offline";
  latency?: number;
  players?: string;
  motd?: string;
  version?: string;
  error?: string;
}

export function PingPage({ onBack }: PingPageProps) {
  const [host, setHost] = useState("");
  const [port, setPort] = useState("");
  const [type, setType] = useState<"java" | "eagler">("eagler");
  const [secure, setSecure] = useState(true);
  const [results, setResults] = useState<PingResult[]>([]);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    if (!host.trim()) return;
    const portNum = port ? parseInt(port) : type === "java" ? 25565 : 443;
    const key = `${type}:${host}:${portNum}`;

    const entry: PingResult = {
      host: host.trim(),
      port: portNum,
      type,
      status: "checking",
    };

    setResults((prev) => [entry, ...prev.filter((r) => `${r.type}:${r.host}:${r.port}` !== key)]);
    setChecking(true);

    try {
      const ws = new WebSocket(
        `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`
      );

      await new Promise<void>((resolve) => {
        ws.onopen = () => resolve();
        ws.onerror = () => resolve();
      });

      const cmd =
        type === "java"
          ? `ping ${entry.host} ${portNum}`
          : `pingeagler ${entry.host} ${portNum}${!secure ? " ws" : ""}`;

      ws.send(JSON.stringify({ type: "command", command: cmd }));

      // Collect logs for ~6s then close
      const logs: string[] = [];
      const timeout = setTimeout(() => {
        ws.close();
        setResults((prev) =>
          prev.map((r) =>
            r.host === entry.host && r.port === entry.port && r.type === entry.type
              ? {
                  ...r,
                  status: "offline" as const,
                  error: "Timed out",
                }
              : r
          )
        );
        setChecking(false);
      }, 8000);

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data as string) as {
            type: string; level?: string; message?: string;
          };
          if (msg.type === "log" && msg.message) {
            const text = msg.message;
            logs.push(text);

            // Parse result from log messages
            if (text.includes("is ONLINE")) {
              clearTimeout(timeout);
              const latencyMatch = text.match(/(\d+)ms/);
              const motdLine = logs.find((l) => l.includes("MOTD:"));
              const playersLine = logs.find((l) => l.includes("Players:"));
              const versionLine = logs.find((l) => l.includes("Version:"));

              setResults((prev) =>
                prev.map((r) =>
                  r.host === entry.host && r.port === entry.port && r.type === entry.type
                    ? {
                        ...r,
                        status: "online" as const,
                        latency: latencyMatch ? parseInt(latencyMatch[1]) : undefined,
                        motd: motdLine?.replace(/.*MOTD:\s*/, "").trim(),
                        players: playersLine?.replace(/.*Players:\s*/, "").trim(),
                        version: versionLine?.replace(/.*Version:\s*/, "").trim(),
                      }
                    : r
                )
              );
              setTimeout(() => { ws.close(); setChecking(false); }, 500);
            } else if (text.includes("is OFFLINE")) {
              clearTimeout(timeout);
              const errMatch = text.match(/OFFLINE\s*[—-]\s*(.+)/);
              setResults((prev) =>
                prev.map((r) =>
                  r.host === entry.host && r.port === entry.port && r.type === entry.type
                    ? { ...r, status: "offline" as const, error: errMatch?.[1] ?? "Unreachable" }
                    : r
                )
              );
              setTimeout(() => { ws.close(); setChecking(false); }, 500);
            }
          }
        } catch {}
      };
    } catch {
      setResults((prev) =>
        prev.map((r) =>
          r.host === entry.host && r.port === entry.port && r.type === entry.type
            ? { ...r, status: "offline" as const, error: "WebSocket error" }
            : r
        )
      );
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <div className="mc-bg" />
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(0,0,0,0.7) 100%)" }}
      />

      <div className="relative z-10 flex flex-col items-center w-full min-h-screen py-8 px-4">
        {/* Header */}
        <div className="w-full max-w-lg flex items-center gap-4 mb-8">
          <button className="mc-btn mc-btn-sm" style={{ maxWidth: 120 }} onClick={onBack}>
            ← Back
          </button>
          <div
            style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: "14px",
              color: "#fff",
              textShadow: "2px 2px 0 #000",
            }}
          >
            Server Ping
          </div>
        </div>

        {/* Input panel */}
        <div className="mc-panel w-full max-w-lg p-5 mb-6">
          <div className="flex gap-2 mb-4">
            {(["eagler", "java"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className="mc-btn mc-btn-sm flex-1"
                style={{
                  maxWidth: "100%",
                  background: type === t ? "#7070d0" : undefined,
                  color: type === t ? "#ffffa0" : undefined,
                  fontSize: "7px",
                }}
              >
                {t === "eagler" ? "Eaglercraft" : "Java (TCP)"}
              </button>
            ))}
          </div>

          <div className="flex gap-2 mb-3">
            <input
              value={host}
              onChange={(e) => setHost(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !checking && check()}
              placeholder="Server host..."
              style={{
                flex: 1,
                background: "#000",
                border: "2px solid #555",
                color: "#fff",
                fontFamily: "'Press Start 2P', monospace",
                fontSize: "8px",
                padding: "8px 10px",
                outline: "none",
              }}
            />
            <input
              value={port}
              onChange={(e) => setPort(e.target.value)}
              placeholder={type === "java" ? "25565" : "443"}
              style={{
                width: 80,
                background: "#000",
                border: "2px solid #555",
                color: "#fff",
                fontFamily: "'Press Start 2P', monospace",
                fontSize: "8px",
                padding: "8px 10px",
                outline: "none",
              }}
            />
          </div>

          {type === "eagler" && (
            <div className="mb-3 flex items-center gap-3">
              <button
                onClick={() => setSecure(!secure)}
                className="mc-btn mc-btn-sm"
                style={{ maxWidth: 160, fontSize: "7px" }}
              >
                {secure ? "wss:// (SSL)" : "ws:// (plain)"}
              </button>
              <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "6px", color: "#888" }}>
                toggle protocol
              </span>
            </div>
          )}

          <button
            className="mc-btn"
            onClick={check}
            disabled={checking || !host.trim()}
          >
            {checking ? "Checking..." : "Ping Server"}
          </button>
        </div>

        {/* Results */}
        {results.length > 0 && (
          <div className="w-full max-w-lg space-y-3">
            {results.map((r, i) => (
              <div key={i} className="mc-panel p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div
                    style={{
                      width: 12, height: 12, flexShrink: 0,
                      background:
                        r.status === "checking" ? "#ffff00" :
                        r.status === "online"   ? "#55ff55" : "#ff5555",
                      boxShadow:
                        r.status === "online" ? "0 0 8px #55ff55" :
                        r.status === "offline" ? "0 0 8px #ff5555" : "0 0 8px #ffff00",
                      animation: r.status === "checking" ? "pulse 1s infinite" : undefined,
                    }}
                  />
                  <span style={{
                    fontFamily: "'Press Start 2P', monospace", fontSize: "9px", color: "#fff",
                  }}>
                    {r.host}:{r.port}
                  </span>
                  <span style={{
                    fontFamily: "'Press Start 2P', monospace", fontSize: "6px",
                    color: "#888", marginLeft: "auto",
                  }}>
                    {r.type === "eagler" ? "EAGLER" : "JAVA"}
                  </span>
                </div>

                {r.status === "checking" && (
                  <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "7px", color: "#ffff55" }}>
                    Checking...
                  </div>
                )}
                {r.status === "online" && (
                  <div className="space-y-1">
                    <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "8px", color: "#55ff55" }}>
                      ONLINE {r.latency !== undefined && `· ${r.latency}ms`}
                    </div>
                    {r.version && (
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "6px", color: "#aaa" }}>
                        {r.version}
                      </div>
                    )}
                    {r.motd && (
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "6px", color: "#ccc", marginTop: 4 }}>
                        {r.motd}
                      </div>
                    )}
                    {r.players && (
                      <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "6px", color: "#55ff55" }}>
                        {r.players} players
                      </div>
                    )}
                  </div>
                )}
                {r.status === "offline" && (
                  <div style={{ fontFamily: "'Press Start 2P', monospace", fontSize: "7px", color: "#ff5555" }}>
                    OFFLINE{r.error ? ` · ${r.error}` : ""}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
