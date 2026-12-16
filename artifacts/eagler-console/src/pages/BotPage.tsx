import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Bot, Globe2, MessageCircle, Radio, ScrollText, Server, ShieldCheck, Square } from "lucide-react";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { BOT_CONFIG, buildConnectionCommand, type BotFormConfig } from "@/config/botConfig";
import type { BotHook } from "@/hooks/useBot";

interface BotPageProps {
  bot: BotHook;
  onBack: () => void;
  onNavigate: (page: "bot" | "console") => void;
}

export function BotPage({ bot, onBack, onNavigate }: BotPageProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const [protocol, setProtocol] = useState<BotFormConfig["protocol"]>(BOT_CONFIG.defaults.protocol);
  const [host, setHost] = useState<string>(BOT_CONFIG.defaults.host);
  const [port, setPort] = useState<string>(BOT_CONFIG.defaults.port);
  const [username, setUsername] = useState<string>(BOT_CONFIG.defaults.username);
  const [version, setVersion] = useState<string>(BOT_CONFIG.defaults.version);
  const [secure, setSecure] = useState<boolean>(BOT_CONFIG.defaults.secure);
  const [chatMessage, setChatMessage] = useState("");
  const [error, setError] = useState("");
  const connectionConfig: BotFormConfig = { protocol, host, port, username, version, secure };
  const connectionCommand = buildConnectionCommand(connectionConfig);

  useEffect(() => {
    const logList = logRef.current;
    if (logList) logList.scrollTop = logList.scrollHeight;
  }, [bot.logs]);

  const connect = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanHost = host.trim();
    const cleanUsername = username.trim();
    const serverPort = Number(port);

    if (!cleanHost || cleanHost.length > BOT_CONFIG.validation.maxHostLength || /\s/.test(cleanHost)) {
      setError("Enter a valid server address.");
      return;
    }
    if (
      !Number.isInteger(serverPort) ||
      serverPort < BOT_CONFIG.validation.minPort ||
      serverPort > BOT_CONFIG.validation.maxPort
    ) {
      setError("Port must be between 1 and 65535.");
      return;
    }
    if (
      !cleanUsername ||
      cleanUsername.length > BOT_CONFIG.validation.maxUsernameLength ||
      !BOT_CONFIG.validation.usernamePattern.test(cleanUsername)
    ) {
      setError(`Bot name must be 1–${BOT_CONFIG.validation.maxUsernameLength} letters, numbers, or underscores.`);
      return;
    }
    if (version.trim().length > BOT_CONFIG.validation.maxVersionLength || /\s/.test(version.trim())) {
      setError(`Version must be ${BOT_CONFIG.validation.maxVersionLength} characters or fewer and contain no spaces.`);
      return;
    }

    setError("");
    bot.sendCommand(connectionCommand);
  };

  const submitChat = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = chatMessage.trim();
    if (!message) return;
    bot.sendCommand(`${BOT_CONFIG.commands.chat} ${message}`);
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
            <input value={username} maxLength={BOT_CONFIG.validation.maxUsernameLength} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label className="bot-field">
            <span>Protocol</span>
            <select
              value={protocol}
              onChange={(event) => {
                const nextProtocol = event.target.value as BotFormConfig["protocol"];
                setProtocol(nextProtocol);
                setPort(BOT_CONFIG.protocolDefaults[nextProtocol].port);
                setVersion(BOT_CONFIG.protocolDefaults[nextProtocol].version);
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
              maxLength={BOT_CONFIG.validation.maxVersionLength}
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
            <button
              type="button"
              className="bot-action-button danger"
              onClick={() => bot.sendCommand(BOT_CONFIG.commands.disconnect)}
              disabled={bot.status === "disconnected"}
            >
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
                <input
                  value={host}
                  maxLength={BOT_CONFIG.validation.maxHostLength}
                  onChange={(event) => setHost(event.target.value)}
                  placeholder="Server address"
                  required
                />
              </label>
              <label className="bot-field bot-port-field">
                <span className="sr-only">Port</span>
                <input
                  type="number"
                  value={port}
                  onChange={(event) => setPort(event.target.value)}
                  min={BOT_CONFIG.validation.minPort}
                  max={BOT_CONFIG.validation.maxPort}
                  required
                />
              </label>
              <button type="submit" className="bot-action-button primary" disabled={bot.status === "connecting" || bot.status === "connected"}>
                <Server size={14} /> Connect
              </button>
            </form>
            <p className={`bot-connection-status ${bot.status}`}>{error || `Status: ${statusText}`}</p>
            <div className="bot-command-preview">
              <span>Command preview</span>
              <code>{host.trim() ? connectionCommand : "Enter a server address to build the command."}</code>
            </div>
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
