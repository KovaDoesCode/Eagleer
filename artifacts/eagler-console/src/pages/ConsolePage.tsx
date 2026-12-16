import { useState } from "react";
import { Terminal } from "@/components/Terminal";
import { StatusPanel } from "@/components/StatusPanel";
import { ConnectionForm } from "@/components/ConnectionForm";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import type { BotHook } from "@/hooks/useBot";
import { ArrowLeft, Cable, Cpu, Power, Radio } from "lucide-react";

interface ConsolePageProps {
  bot: BotHook;
  onBack: () => void;
  onNavigate: (page: "bot" | "console") => void;
}

export function ConsolePage({ bot, onBack, onNavigate }: ConsolePageProps) {
  const [classicMode, setClassicMode] = useState(false);
  const [showConnection, setShowConnection] = useState(bot.status !== "connected");

  const toggleClassic = () => setClassicMode((v) => !v);

  const statusAccent =
    bot.status === "connected"  ? "#4ade80" :
    bot.status === "connecting" ? "#fbbf24" :
    bot.status === "error"      ? "#f87171" : "#334155";

  const statusLabel =
    bot.status === "connected"  ? "ONLINE" :
    bot.status === "connecting" ? "CONNECTING..." :
    bot.status === "error"      ? "ERROR" : "OFFLINE";

  // ── Classic header ──────────────────────────────────────────────────────
  if (classicMode) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "#0a0a14" }}>
        <header className="border-b border-green-900/40 px-4 py-2 flex items-center justify-between" style={{ background: "#111" }}>
          <div className="flex items-center gap-3">
            <button className="mc-btn mc-btn-sm" style={{ maxWidth: 90, fontSize: "6px" }} onClick={onBack}>← Home</button>
            <WorkspaceTabs active="console" onNavigate={onNavigate} />
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
            <span className="text-green-300 font-bold tracking-widest text-sm uppercase" style={{ fontFamily: "monospace" }}>
              Eagleer V3
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-green-700" style={{ fontFamily: "monospace" }}>
            <span>mineflayer bot client</span>·
            <span className={bot.status === "connected" ? "text-green-400" : bot.status === "connecting" ? "text-yellow-400" : bot.status === "error" ? "text-red-400" : "text-green-800"}>
              {bot.status}
            </span>
          </div>
          <button className="mc-btn mc-btn-sm" style={{ maxWidth: 110, fontSize: "6px" }} onClick={toggleClassic}>
            Modern UI
          </button>
        </header>
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 flex flex-col overflow-hidden" style={{ background: "#0d0d0d", borderRight: "1px solid #1a1a1a" }}>
            <Terminal bot={bot} classicMode={classicMode} onToggleClassic={toggleClassic} />
          </main>
          <aside style={{ width: 220, flexShrink: 0 }}>
            <StatusPanel bot={bot} classicMode={classicMode} />
          </aside>
        </div>
      </div>
    );
  }

  // ── Modern console ──────────────────────────────────────────────────────
  return (
    <div className="console-page">
      <header className="console-topbar">
        <button className="console-home-button" onClick={onBack} aria-label="Return home">
          <ArrowLeft size={15} />
          <span>Home</span>
        </button>
        <WorkspaceTabs active="console" onNavigate={onNavigate} />
        <div className="console-brand">
          <span className="console-brand-mark"><Radio size={17} /></span>
          <span className="console-brand-name">EAGLEER</span>
          <span className="console-brand-version">V3</span>
        </div>

        <div className="console-topbar-server">
          {bot.state.host ? (
            <>
              <span className="server-host">{bot.state.host}:{bot.state.port}</span>
              {bot.state.username && <span className="server-user">as {bot.state.username}</span>}
            </>
          ) : (
            <span className="server-idle"><Cable size={14} /> No server selected</span>
          )}
        </div>

        <div className={`console-status ${bot.status}`} role="status">
          <span className="console-status-dot" />
          <span>{statusLabel}</span>
        </div>

        <div className="console-header-actions">
          {bot.status === "connected" && (
            <button className="console-button danger compact" onClick={() => bot.sendCommand("disconnect")}>
              <Power size={14} /> Disconnect
            </button>
          )}
          <button className="console-button secondary compact" onClick={toggleClassic}>
            <Cpu size={14} /> {classicMode ? "Modern UI" : "Classic"}
          </button>
        </div>
      </header>

      <div className="console-workspace">
        <main className={showConnection ? "console-main" : "console-main connection-expanded"}>
          <div className="console-section-heading">
            <div>
              <p className="console-eyebrow">LIVE CONTROL</p>
              <h1>{bot.status === "connected" ? "Bot console" : "Connect to a server"}</h1>
            </div>
            {!showConnection && (
              <button
                className="console-button secondary"
                onClick={() => setShowConnection(true)}
                aria-label="Show connection form"
              >
                <Cable size={15} /> New connection
              </button>
            )}
          </div>

          {showConnection && (
            <ConnectionForm
              bot={bot}
              onConnected={() => setShowConnection(false)}
              onHide={() => setShowConnection(false)}
            />
          )}

          <section className="console-terminal-card" aria-label="Command terminal">
            <Terminal bot={bot} classicMode={classicMode} onToggleClassic={toggleClassic} />
          </section>
        </main>

        <aside className="console-sidebar" aria-label="Bot status and quick reference">
          <StatusPanel bot={bot} classicMode={false} />
        </aside>
      </div>
    </div>
  );
}
