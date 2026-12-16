import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Bot, Globe2, MessageCircle, Radio, ScrollText, Server, ShieldCheck, Square } from "lucide-react";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import type { BotConnectionRequest, BotHook } from "@/hooks/useBot";

interface BotPageProps {
  bot: BotHook;
  onBack: () => void;
  onNavigate: (page: "bot" | "console") => void;
}

export function BotPage({ bot, onBack, onNavigate }: BotPageProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const [protocol, setProtocol] = useState<BotConnectionRequest["protocol"]>("minecraft");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("25565");
  const [username, setUsername] = useState("EagleBot");
  const [version, setVersion] = useState("");
  const [secure, setSecure] = useState(true);
  const [chatMessage, setChatMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const logList = logRef.current;
    if (logList) logList.scrollTop = logList.scrollHeight;
  }, [bot.logs]);

  const connect = (event: FormEvent<HTMLFormElement>) => {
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
      setError("Bot name must be 1–16 letters, numbers, or underscores.");
      return;
    }

    setError("");
    bot.sendConnection({
      protocol,
      host: cleanHost,
      port: serverPort,
      username: cleanUsername,
      version: version.trim() || undefined,
      secure,
    });
  };

  const submitChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = chatMessage.trim();
    if (!message) return;
    bot.sendCommand(`chat ${message}`);
    setChatMessage("");
  };

  const statusText =
    bot.status === "connected" ? `Connected to ${bot.state.host}` :
    bot.status === "connecting" ? "Connecting…" :
    bot.status === "error" ? "Connection error" : "Not connected";

  return (
    <div className="bot-page">
      <header className="bot-topbar">
        <button className="bot-home-button" onClick={onBack} aria-label="Return home">
          <ArrowLeft size={15} />
          <span>Home</span>
        </button>
        <WorkspaceTabs active="bot" onNavigate={onNavigate} />
        <div className="bot-brand">
          <span className="bot-brand-icon"><Radio size={16} /></span>
          <strong>EAGLEER</strong>
          <span>BOT CONTROL</span>
        </div>
        <div className={`bot-status ${bot.status}`} role="status">
          <span />
          {bot.status.toUpperCase()}
        </div>
      </header>

      <div className="bot-layout">
        <aside className="bot-settings-card">
          <h1><Bot size={17} /> Bot Settings</h1>
          <label className="bot-field">
            <span>Bot Name</span>
            <input value={username} maxLength={16} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label className="bot-field">
            <span>Protocol</span>
            <select
              value={protocol}
              onChange={(event) => {
                const nextProtocol = event.target.value as BotConnectionRequest["protocol"];
                setProtocol(nextProtocol);
                setPort(nextProtocol === "eagler" ? "443" : "25565");
                setVersion(nextProtocol === "eagler" ? "1.12.2" : "");
              }}
            >
              <option value="minecraft">Minecraft Java</option>
              <option value="eagler">Eaglercraft</option>
            </select>
          </label>
          <label className="bot-field">
            <span>Version</span>
            <input
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              placeholder={protocol === "eagler" ? "1.12.2" : "Auto detect"}
            />
          </label>
          {protocol === "eagler" && (
            <label className="bot-checkbox">
              <input type="checkbox" checked={secure} onChange={(event) => setSecure(event.target.checked)} />
              <span><ShieldCheck size={14} /> Secure WebSocket</span>
            </label>
          )}
          <div className="bot-sidebar-actions">
            <button type="submit" form="bot-connect-form" className="bot-action-button primary" disabled={bot.status === "connecting" || bot.status === "connected"}>
              <Bot size={14} /> {bot.status === "connecting" ? "Starting…" : bot.status === "connected" ? "Bot Online" : "Start Bot"}
            </button>
            <button type="button" className="bot-action-button danger" onClick={() => bot.sendCommand("disconnect")} disabled={bot.status === "disconnected"}>
              <Square size={13} /> Stop
            </button>
            <button type="button" className="bot-action-button" onClick={bot.clearLogs}>
              Clear Log
            </button>
          </div>
          <p className="bot-safety-note">Controls one bot connection. Use only on servers you’re authorized to access.</p>
        </aside>

        <main className="bot-main">
          <section className="bot-card bot-connection-card">
            <h2><Globe2 size={16} /> Server Connection</h2>
            <form id="bot-connect-form" onSubmit={connect}>
              <label className="bot-field">
                <span className="sr-only">Server address</span>
                <input value={host} onChange={(event) => setHost(event.target.value)} placeholder="Server address" required />
              </label>
              <label className="bot-field bot-port-field">
                <span className="sr-only">Port</span>
                <input type="number" value={port} onChange={(event) => setPort(event.target.value)} min={1} max={65535} required />
              </label>
              <button type="submit" className="bot-action-button primary" disabled={bot.status === "connecting" || bot.status === "connected"}>
                <Server size={14} /> Connect
              </button>
            </form>
            <p className={`bot-connection-status ${bot.status}`}>{error || `Status: ${statusText}`}</p>
          </section>

          <section className="bot-card bot-log-card">
            <h2><ScrollText size={16} /> Activity Log</h2>
            <div className="bot-log-list" ref={logRef} aria-live="polite">
              {bot.logs.length === 0 ? (
                <p className="bot-log-empty">Bot activity will appear here after connecting.</p>
              ) : bot.logs.map((entry) => (
                <p key={entry.id} className={`bot-log-entry ${entry.level}`}>
                  <time>{entry.timestamp.toLocaleTimeString()}</time>
                  <span>{entry.message}</span>
                </p>
              ))}
            </div>
          </section>

          <section className="bot-card bot-chat-card">
            <h2><MessageCircle size={16} /> In-game Chat</h2>
            <form onSubmit={submitChat}>
              <input
                value={chatMessage}
                onChange={(event) => setChatMessage(event.target.value)}
                placeholder="Type a message for the connected bot…"
                aria-label="In-game chat message"
              />
              <button type="submit" className="bot-action-button primary" disabled={!chatMessage.trim()}>
                Send
              </button>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}
