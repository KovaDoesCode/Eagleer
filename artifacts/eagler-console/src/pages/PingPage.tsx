import { useState, type FormEvent } from "react";
import {
  Activity,
  ArrowLeft,
  Check,
  CircleAlert,
  Clock3,
  Globe2,
  LoaderCircle,
  Network,
  Radio,
  Server,
  ShieldCheck,
} from "lucide-react";
import { getWebSocketUrl } from "@/hooks/useBot";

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
      const ws = new WebSocket(getWebSocketUrl());

      await new Promise<void>((resolve) => {
        ws.onopen = () => resolve();
        ws.onerror = () => resolve();
      });

      const cmd =
        type === "java"
          ? `ping ${entry.host} ${portNum}`
          : `pingeagler ${entry.host} ${portNum}${!secure ? " ws" : ""}`;

      ws.send(JSON.stringify({ type: "command", command: cmd }));

      const logs: string[] = [];
      const timeout = setTimeout(() => {
        ws.close();
        setResults((prev) =>
          prev.map((r) =>
            r.host === entry.host && r.port === entry.port && r.type === entry.type
              ? { ...r, status: "offline" as const, error: "Timed out" }
              : r
          )
        );
        setChecking(false);
      }, 8000);

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data as string) as {
            type: string;
            level?: string;
            message?: string;
          };
          if (msg.type === "log" && msg.message) {
            const text = msg.message;
            logs.push(text);

            if (text.includes("is ONLINE")) {
              clearTimeout(timeout);
              const latencyMatch = text.match(/(\d+)ms/);
              const motdLine = logs.find((line) => line.includes("MOTD:"));
              const playersLine = logs.find((line) => line.includes("Players:"));
              const versionLine = logs.find((line) => line.includes("Version:"));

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

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void check();
  };

  return (
    <div className="ping-page">
      <header className="ping-topbar">
        <button className="console-home-button" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Home</span>
        </button>
        <div className="console-brand">
          <span className="console-brand-mark"><Radio size={17} /></span>
          <span className="console-brand-name">EAGLEER</span>
          <span className="console-brand-version">V3</span>
        </div>
        <div className="ping-tool-label"><Activity size={15} /> NETWORK TOOLS</div>
      </header>

      <main className="ping-content">
        <section className="ping-heading">
          <p className="console-eyebrow">SERVER UTILITIES</p>
          <h1>Server checker</h1>
          <p>Check whether a Minecraft or Eaglercraft server is reachable.</p>
        </section>

        <div className="ping-layout">
          <form className="ping-card" onSubmit={submit}>
            <div className="ping-card-heading">
              <span className="ping-card-icon"><Server size={18} /></span>
              <div>
                <h2>Connection details</h2>
                <p>Choose a protocol and enter the server address.</p>
              </div>
            </div>

            <div className="ping-protocols" role="group" aria-label="Server protocol">
              <button
                type="button"
                className={type === "eagler" ? "ping-protocol active" : "ping-protocol"}
                onClick={() => setType("eagler")}
                aria-pressed={type === "eagler"}
              >
                <Globe2 size={16} />
                <span><strong>Eaglercraft</strong><small>WebSocket</small></span>
              </button>
              <button
                type="button"
                className={type === "java" ? "ping-protocol active" : "ping-protocol"}
                onClick={() => setType("java")}
                aria-pressed={type === "java"}
              >
                <Network size={16} />
                <span><strong>Minecraft Java</strong><small>TCP</small></span>
              </button>
            </div>

            <div className="ping-fields">
              <label className="console-field">
                <span>Server address</span>
                <input
                  value={host}
                  onChange={(event) => setHost(event.target.value)}
                  placeholder="play.example.net"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              </label>
              <label className="console-field">
                <span>Port <em>default: {type === "java" ? "25565" : "443"}</em></span>
                <input
                  type="number"
                  value={port}
                  onChange={(event) => setPort(event.target.value)}
                  placeholder={type === "java" ? "25565" : "443"}
                  min={1}
                  max={65535}
                />
              </label>
            </div>

            {type === "eagler" && (
              <label className="ping-secure-toggle">
                <input
                  type="checkbox"
                  checked={secure}
                  onChange={(event) => setSecure(event.target.checked)}
                />
                <ShieldCheck size={16} />
                <span><strong>Secure WebSocket</strong><small>Use encrypted WSS connection</small></span>
              </label>
            )}

            <div className="ping-form-footer">
              <span><ShieldCheck size={14} /> Only checks server availability.</span>
              <button className="console-button primary" type="submit" disabled={checking || !host.trim()}>
                {checking ? <LoaderCircle size={16} className="ping-spinner" /> : <Activity size={16} />}
                {checking ? "Checking…" : "Check server"}
              </button>
            </div>
          </form>

          <section className="ping-results" aria-live="polite" aria-label="Server check results">
            <div className="ping-results-heading">
              <div>
                <h2>Recent checks</h2>
                <p>Results from this session</p>
              </div>
              <span className="ping-result-count">{results.length}</span>
            </div>

            {results.length === 0 ? (
              <div className="ping-empty">
                <span><Radio size={20} /></span>
                <strong>No checks yet</strong>
                <p>Enter a server address to see its connection status here.</p>
              </div>
            ) : (
              <div className="ping-result-list">
                {results.map((result) => (
                  <article
                    key={`${result.type}:${result.host}:${result.port}`}
                    className={`ping-result ${result.status}`}
                  >
                    <div className="ping-result-topline">
                      <span className={`ping-result-indicator ${result.status}`}>
                        {result.status === "checking" ? <LoaderCircle size={14} className="ping-spinner" /> :
                          result.status === "online" ? <Check size={14} /> : <CircleAlert size={14} />}
                      </span>
                      <div className="ping-result-address">
                        <strong>{result.host}</strong>
                        <span>:{result.port}</span>
                      </div>
                      <span className={`ping-result-status ${result.status}`}>
                        {result.status === "checking" ? "CHECKING" : result.status === "online" ? "ONLINE" : "OFFLINE"}
                      </span>
                    </div>

                    <div className="ping-result-meta">
                      <span>{result.type === "eagler" ? <Globe2 size={13} /> : <Network size={13} />}
                        {result.type === "eagler" ? "Eaglercraft" : "Minecraft Java"}</span>
                      {result.latency !== undefined && (
                        <span><Clock3 size={13} /> {result.latency} ms</span>
                      )}
                    </div>
                    {result.status === "checking" && <p className="ping-result-message">Waiting for server response…</p>}
                    {result.status === "offline" && result.error && (
                      <p className="ping-result-error">{result.error}</p>
                    )}
                    {result.status === "online" && (
                      <div className="ping-result-details">
                        {result.version && <span>{result.version}</span>}
                        {result.players && <span>{result.players} players</span>}
                        {result.motd && <p>{result.motd}</p>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <footer className="ping-footer">
          <span>Use only on servers you own or have permission to test.</span>
        </footer>
      </main>
    </div>
  );
}
