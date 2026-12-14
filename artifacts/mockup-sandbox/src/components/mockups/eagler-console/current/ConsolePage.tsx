import { useState } from "react";
import { Terminal } from "./Terminal";
import { StatusPanel } from "./StatusPanel";
import { useBot } from "./useBot";

interface ConsolePageProps {
  onBack: () => void;
}

export function ConsolePage({ onBack }: ConsolePageProps) {
  const bot = useBot();
  const [classicMode, setClassicMode] = useState(false);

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

  // ── Modern header ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#030510" }}>
      {/* Header */}
      <header
        style={{
          background: "rgba(4,6,15,0.95)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          boxShadow: "0 1px 0 rgba(56,189,248,0.08), 0 4px 24px rgba(0,0,0,0.6)",
          padding: "7px 14px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexShrink: 0,
          zIndex: 20,
          position: "relative",
        }}
      >
        {/* Back button */}
        <button className="mc-btn mc-btn-sm" style={{ maxWidth: 90, fontSize: "6px" }} onClick={onBack}>
          ← Home
        </button>

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{
            fontFamily: "'Press Start 2P', monospace",
            fontSize: 11,
            color: "#ffffff",
            textShadow: "0 0 20px rgba(255,255,255,0.4), 2px 2px 0 #000",
            letterSpacing: 1,
          }}>
            EAGLEER
          </span>
          <span style={{
            fontFamily: "'Press Start 2P', monospace",
            fontSize: 8,
            color: "#38bdf8",
            textShadow: "0 0 12px #38bdf8",
          }}>
            V3
          </span>
        </div>

        {/* Server info (when connected) */}
        {bot.state.host && (
          <div
            style={{
              background: "rgba(56,189,248,0.08)",
              border: "1px solid rgba(56,189,248,0.2)",
              borderRadius: 4,
              padding: "3px 10px",
              fontFamily: "monospace",
              fontSize: 10,
              color: "#64748b",
            }}
          >
            <span style={{ color: "#38bdf8" }}>{bot.state.host}</span>
            <span style={{ color: "#1e3a5f" }}>:{bot.state.port}</span>
            {bot.state.username && (
              <span style={{ color: "#475569", marginLeft: 8 }}>· {bot.state.username}</span>
            )}
          </div>
        )}

        {/* Status badge */}
        <div
          style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}
        >
          <div style={{
            width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
            background: statusAccent,
            boxShadow: `0 0 8px ${statusAccent}, 0 0 20px ${statusAccent}55`,
            animation: bot.status === "connecting" ? "pulse 0.8s infinite" : undefined,
          }} />
          <span style={{
            fontFamily: "'Press Start 2P', monospace",
            fontSize: 7,
            color: statusAccent,
            textShadow: `0 0 10px ${statusAccent}`,
          }}>
            {statusLabel}
          </span>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Terminal */}
        <main
          className="flex-1 flex flex-col overflow-hidden"
          style={{ borderRight: "1px solid rgba(255,255,255,0.04)" }}
        >
          <Terminal bot={bot} classicMode={classicMode} onToggleClassic={toggleClassic} />
        </main>

        {/* Status sidebar */}
        <aside
          style={{
            width: 200,
            flexShrink: 0,
            borderLeft: "1px solid rgba(255,255,255,0.05)",
            boxShadow: "-4px 0 24px rgba(0,0,0,0.4)",
          }}
        >
          <StatusPanel bot={bot} classicMode={classicMode} />
        </aside>
      </div>
    </div>
  );
}
