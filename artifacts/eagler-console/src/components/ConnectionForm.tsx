import { useState, type FormEvent } from "react";
import { ArrowUpRight, Globe2, LockKeyhole, Network, PlugZap, ShieldCheck, X } from "lucide-react";
import type { BotConnectionRequest, BotHook } from "@/hooks/useBot";

interface ConnectionFormProps {
  bot: BotHook;
  onConnected: () => void;
  onHide: () => void;
}

export function ConnectionForm({ bot, onConnected, onHide }: ConnectionFormProps) {
  const [protocol, setProtocol] = useState<BotConnectionRequest["protocol"]>("minecraft");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("25565");
  const [username, setUsername] = useState("EagleBot");
  const [version, setVersion] = useState("");
  const [secure, setSecure] = useState(true);
  const [proxyEnabled, setProxyEnabled] = useState(false);
  const [proxyUrl, setProxyUrl] = useState("");
  const [error, setError] = useState("");

  const selectProtocol = (next: BotConnectionRequest["protocol"]) => {
    setProtocol(next);
    setPort(next === "eagler" ? "443" : "25565");
    setVersion(next === "eagler" ? "1.12.2" : "");
    setError("");
  };

  const ping = () => {
    if (!host.trim()) {
      setError("Enter a server address first.");
      return;
    }
    const serverPort = Number(port);
    if (!Number.isInteger(serverPort) || serverPort < 1 || serverPort > 65535) {
      setError("Port must be between 1 and 65535.");
      return;
    }
    setError("");
    bot.sendCommand(
      protocol === "eagler"
        ? `pingeagler ${host.trim()} ${serverPort}${secure ? "" : " ws"}`
        : `ping ${host.trim()} ${serverPort}`,
    );
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanHost = host.trim();
    const cleanUsername = username.trim();
    const serverPort = Number(port);

    if (!cleanHost || /\s/.test(cleanHost)) {
      setError("Enter a valid server address.");
      return;
    }
    if (!Number.isInteger(serverPort) || serverPort < 1 || serverPort > 65535) {
      setError("Port must be between 1 and 65535.");
      return;
    }
    if (!/^[A-Za-z0-9_]{1,16}$/.test(cleanUsername)) {
      setError("Username must be 1–16 letters, numbers, or underscores.");
      return;
    }

    const cleanProxy = proxyEnabled ? proxyUrl.trim() : "";
    if (cleanProxy) {
      try {
        const parsed = new URL(cleanProxy);
        if (!["socks5:", "socks5h:"].includes(parsed.protocol) || !parsed.hostname || !["", "/"].includes(parsed.pathname) || parsed.search || parsed.hash) {
          throw new Error();
        }
      } catch {
        setError("Use a SOCKS5 URL such as socks5://user:pass@proxy.example:1080.");
        return;
      }
    }

    setError("");
    const request: BotConnectionRequest = {
      protocol,
      host: cleanHost,
      port: serverPort,
      username: cleanUsername,
      version: version.trim() || undefined,
      secure,
      proxyUrl: cleanProxy || undefined,
    };
    bot.sendConnection(request);
    onConnected();
  };

  return (
    <section className="connection-card" aria-labelledby="connection-title">
      <div className="connection-card-heading">
        <div className="connection-title-wrap">
          <span className="connection-icon"><PlugZap size={17} /></span>
          <div>
            <h2 id="connection-title">New connection</h2>
            <p>Choose a server and route for this session.</p>
          </div>
        </div>
        <div className="connection-heading-actions">
          <div className="connection-tabs" role="group" aria-label="Connection type">
            <button
              type="button"
              className={protocol === "minecraft" ? "connection-tab active" : "connection-tab"}
              onClick={() => selectProtocol("minecraft")}
            >
              <Network size={14} /> Minecraft
            </button>
            <button
              type="button"
              className={protocol === "eagler" ? "connection-tab active" : "connection-tab"}
              onClick={() => selectProtocol("eagler")}
            >
              <Globe2 size={14} /> Eaglercraft
            </button>
          </div>
          <button
            type="button"
            className="connection-hide-button"
            onClick={onHide}
            aria-label="Hide connection form"
            title="Hide connection form"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <form onSubmit={submit}>
        <div className="connection-grid">
          <label className="console-field field-host">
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
          <label className="console-field field-port">
            <span>Port</span>
            <input
              type="number"
              value={port}
              onChange={(event) => setPort(event.target.value)}
              min={1}
              max={65535}
              required
            />
          </label>
          <label className="console-field field-username">
            <span>Bot name</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={16}
              autoComplete="off"
              required
            />
          </label>
          <label className="console-field field-version">
            <span>Version <em>optional</em></span>
            <input
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              placeholder={protocol === "eagler" ? "1.12.2" : "Auto detect"}
              autoComplete="off"
            />
          </label>
        </div>

        <div className="connection-options">
          <label className="connection-toggle">
            <input type="checkbox" checked={proxyEnabled} onChange={(event) => setProxyEnabled(event.target.checked)} />
            <span className="toggle-track" aria-hidden="true"><span /></span>
            <span className="toggle-copy">
              <strong><ShieldCheck size={14} /> Route through SOCKS5</strong>
              <small>Used only for this single connection</small>
            </span>
          </label>
          {protocol === "eagler" && (
            <label className="secure-toggle">
              <input type="checkbox" checked={secure} onChange={(event) => setSecure(event.target.checked)} />
              <LockKeyhole size={14} />
              Secure WebSocket
            </label>
          )}
        </div>

        {proxyEnabled && (
          <label className="console-field proxy-field">
            <span>SOCKS5 proxy URL <em>not saved</em></span>
            <input
              type="password"
              value={proxyUrl}
              onChange={(event) => setProxyUrl(event.target.value)}
              placeholder="socks5://user:pass@proxy.example:1080"
              autoComplete="new-password"
              spellCheck={false}
            />
            <small>SOCKS5/SOCKS5h only. Proxy credentials stay in this form and are never shown in the log.</small>
          </label>
        )}

        <div className="connection-form-footer">
          <div className="connection-feedback" role="status" aria-live="polite">
            {error ? <span className="connection-error">{error}</span> : (
              <span><ShieldCheck size={13} /> Connection details stay local to this session.</span>
            )}
          </div>
          <div className="connection-actions">
            <button type="button" className="console-button secondary" onClick={ping}>
              <ArrowUpRight size={14} /> Test server
            </button>
            <button type="submit" className="console-button primary" disabled={bot.status === "connecting"}>
              <PlugZap size={15} /> {bot.status === "connecting" ? "Connecting…" : "Connect"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
