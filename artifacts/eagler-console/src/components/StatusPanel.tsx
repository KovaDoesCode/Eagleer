import type { ReactNode } from "react";
import type { BotHook } from "@/hooks/useBot";

// Pixel heart/food bar
function PixelHearts({ value, max, color }: { value: number; max: number; color: string }) {
  const filled = Math.round((value / max) * 10);
  return (
    <div style={{ display: "flex", gap: 2, flexWrap: "wrap", marginTop: 4 }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 12, height: 12,
            background: i < filled ? color : "rgba(255,255,255,0.07)",
            boxShadow: i < filled ? `0 0 6px ${color}` : "none",
            borderRadius: 1,
            transition: "background 0.2s, box-shadow 0.2s",
          }}
        />
      ))}
    </div>
  );
}

function GlassCard({ children, accent = "#38bdf8" }: { children: ReactNode; accent?: string }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.04)",
        backdropFilter: "blur(12px)",
        border: `1px solid rgba(255,255,255,0.08)`,
        borderTop: `1px solid rgba(255,255,255,0.12)`,
        borderLeft: `1px solid ${accent}33`,
        borderRadius: 6,
        marginBottom: 8,
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}

function CardHeader({ label, accent = "#38bdf8" }: { label: string; accent?: string }) {
  return (
    <div
      style={{
        padding: "5px 10px",
        background: `linear-gradient(90deg, ${accent}18 0%, transparent 100%)`,
        borderBottom: `1px solid ${accent}22`,
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
        fontSize: 9,
        color: accent,
        textShadow: `0 0 10px ${accent}`,
        letterSpacing: 1,
        textTransform: "uppercase",
      }}
    >
      {label}
    </div>
  );
}

function Val({ label, value, color = "#94a3b8" }: { label: string; value: string | number; color?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "2px 0" }}>
      <span style={{ fontFamily: "monospace", fontSize: 10, color: "#475569" }}>{label}</span>
      <span style={{ fontFamily: "monospace", fontSize: 10, color, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

export function StatusPanel({ bot, classicMode }: { bot: BotHook; classicMode: boolean }) {
  const { state } = bot;

  // ── Classic mode ─────────────────────────────────────────────────────────
  if (classicMode) {
    const statusColor =
      state.status === "connected"  ? "text-emerald-400" :
      state.status === "connecting" ? "text-yellow-400 animate-pulse" :
      state.status === "error"      ? "text-red-400" : "text-green-800";
    const statusDot =
      state.status === "connected"  ? "bg-emerald-400" :
      state.status === "connecting" ? "bg-yellow-400 animate-pulse" :
      state.status === "error"      ? "bg-red-400" : "bg-green-900";

    return (
      <div className="h-full overflow-y-auto text-sm" style={{ background: "#0f0f1a" }}>
        {[
          <div key="conn" className="border-b border-green-900/30 px-3 py-3">
            <div className="text-green-700 text-xs font-bold uppercase tracking-widest mb-2">Connection</div>
            <div className="flex items-center gap-2 mb-1">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDot}`} />
              <span className={`font-semibold capitalize ${statusColor}`}>{state.status}</span>
            </div>
            {state.host && <div className="text-green-700 text-xs mt-1 break-all">{state.host}:{state.port}</div>}
            {state.username && <div className="text-green-600 text-xs mt-0.5">as {state.username}</div>}
          </div>,
        ]}

        {state.status === "connected" && (
          <>
            <div className="border-b border-green-900/30 px-3 py-3">
              <div className="text-green-700 text-xs font-bold uppercase tracking-widest mb-2">Vitals</div>
              {state.health !== undefined && (
                <div className="mb-2">
                  <div className="flex justify-between text-xs text-green-600 mb-1">
                    <span>Health ❤</span><span className="text-green-400">{Math.round(state.health)}/20</span>
                  </div>
                  <div className="w-full bg-green-950/40 rounded-full h-1.5 overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${(state.health / 20) * 100}%` }} />
                  </div>
                </div>
              )}
              {state.food !== undefined && (
                <div>
                  <div className="flex justify-between text-xs text-green-600 mb-1">
                    <span>Food 🍖</span><span className="text-green-400">{Math.round(state.food)}/20</span>
                  </div>
                  <div className="w-full bg-green-950/40 rounded-full h-1.5 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${(state.food / 20) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
            <div className="border-b border-green-900/30 px-3 py-3">
              <div className="text-green-700 text-xs font-bold uppercase tracking-widest mb-2">Position</div>
              {state.position ? (
                <div className="space-y-0.5 text-xs font-mono">
                  {(["x","y","z"] as const).map(k => (
                    <div key={k} className="flex justify-between">
                      <span className="text-green-700 uppercase">{k}</span>
                      <span className="text-green-400">{state.position![k]}</span>
                    </div>
                  ))}
                </div>
              ) : <div className="text-green-800 text-xs">Waiting...</div>}
            </div>
            <div className="border-b border-green-900/30 px-3 py-3">
              <div className="text-green-700 text-xs font-bold uppercase tracking-widest mb-2">Players</div>
              {state.players && state.players.length > 0 ? (
                state.players.map(p => (
                  <div key={p} className="flex items-center gap-1.5 text-xs">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-600" />
                    <span className="text-green-400 truncate">{p}</span>
                  </div>
                ))
              ) : <div className="text-green-800 text-xs">No players</div>}
            </div>
          </>
        )}
      </div>
    );
  }

  // ── Modern mode ───────────────────────────────────────────────────────────
  const statusAccent =
    state.status === "connected"  ? "#4ade80" :
    state.status === "connecting" ? "#fbbf24" :
    state.status === "error"      ? "#f87171" : "#334155";
  const statusLabel =
    state.status === "connected"  ? "ONLINE" :
    state.status === "connecting" ? "CONNECTING" :
    state.status === "error"      ? "ERROR" : "OFFLINE";

  return (
    <div
      className="console-sidebar-inner h-full overflow-y-auto"
      style={{ background: "#030510", padding: "10px 8px" }}
    >
      {/* Status card */}
      <GlassCard accent={statusAccent}>
        <CardHeader label="Connection" accent={statusAccent} />
        <div style={{ padding: "8px 10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <div style={{
              width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
              background: statusAccent,
              boxShadow: `0 0 8px ${statusAccent}, 0 0 16px ${statusAccent}55`,
              animation: state.status === "connecting" ? "pulse 0.8s infinite" : undefined,
            }} />
            <span style={{
              fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif", fontSize: 10, fontWeight: 700,
              color: statusAccent, textShadow: `0 0 10px ${statusAccent}`,
            }}>
              {statusLabel}
            </span>
          </div>
          {state.host && (
            <div style={{ fontFamily: "monospace", fontSize: 10, color: "#64748b", wordBreak: "break-all", marginBottom: 2 }}>
              {state.host}<span style={{ color: "#334155" }}>:{state.port}</span>
            </div>
          )}
          {state.username && (
            <div style={{ fontFamily: "monospace", fontSize: 10, color: "#38bdf8", textShadow: "0 0 6px #38bdf855" }}>
              as {state.username}
            </div>
          )}
          <Val
            label="Route"
            value={state.proxyEnabled ? "SOCKS5 proxy" : "Direct"}
            color={state.proxyEnabled ? "#c4b5fd" : "#64748b"}
          />
        </div>
      </GlassCard>

      {state.status === "connected" && (
        <>
          {/* Health & Food */}
          <GlassCard accent="#f87171">
            <CardHeader label="Vitals" accent="#f87171" />
            <div style={{ padding: "8px 10px" }}>
              {state.health !== undefined && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "#f87171" }}>❤ Health</span>
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "#fca5a5", fontWeight: 700 }}>
                      {Math.round(state.health)}/20
                    </span>
                  </div>
                  <PixelHearts value={state.health} max={20} color="#f87171" />
                </div>
              )}
              {state.food !== undefined && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "#fbbf24" }}>🍖 Food</span>
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "#fde68a", fontWeight: 700 }}>
                      {Math.round(state.food)}/20
                    </span>
                  </div>
                  <PixelHearts value={state.food} max={20} color="#fbbf24" />
                </div>
              )}
              {state.health === undefined && state.food === undefined && (
                <div style={{ fontFamily: "monospace", fontSize: 10, color: "#334155" }}>Waiting for data...</div>
              )}
            </div>
          </GlassCard>

          {/* Position */}
          <GlassCard accent="#a78bfa">
            <CardHeader label="Position" accent="#a78bfa" />
            <div style={{ padding: "8px 10px" }}>
              {state.position ? (
                <>
                  <Val label="X" value={state.position.x} color="#f9a8d4" />
                  <Val label="Y" value={state.position.y} color="#86efac" />
                  <Val label="Z" value={state.position.z} color="#7dd3fc" />
                </>
              ) : (
                <div style={{ fontFamily: "monospace", fontSize: 10, color: "#334155" }}>Waiting...</div>
              )}
            </div>
          </GlassCard>

          {/* Players */}
          <GlassCard accent="#4ade80">
            <CardHeader label={`Players${state.players ? ` (${state.players.length})` : ""}`} accent="#4ade80" />
            <div style={{ padding: "8px 10px" }}>
              {state.players && state.players.length > 0 ? (
                state.players.map((p) => (
                  <div key={p} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <div style={{ width: 6, height: 6, borderRadius: 1, background: "#4ade80", boxShadow: "0 0 6px #4ade80", flexShrink: 0 }} />
                    <span style={{ fontFamily: "monospace", fontSize: 10, color: "#86efac", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p}
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ fontFamily: "monospace", fontSize: 10, color: "#334155" }}>No players online</div>
              )}
            </div>
          </GlassCard>
        </>
      )}

      {/* Quick ref */}
      <GlassCard accent="#38bdf8">
        <CardHeader label="Quick Ref" accent="#38bdf8" />
        <div style={{ padding: "6px 10px" }}>
          {[
            ["connect-eagler", "Connect Eagler"],
            ["connect", "Connect TCP"],
            ["disconnect", "Disconnect"],
            ["chat <msg>", "Send chat"],
            ["walk <dir>", "Walk continuously"],
            ["stopwalk", "Stop walking"],
            ["jump", "Jump"],
            ["attack", "Attack entity"],
            ["skin <name>", "Set skin"],
            ["ping <host>", "Ping server"],
            ["old", "Toggle classic UI"],
          ].map(([cmd, desc]) => (
            <div key={cmd} style={{ marginBottom: 4 }}>
              <div style={{ fontFamily: "monospace", fontSize: 9, color: "#38bdf8", textShadow: "0 0 6px #38bdf855" }}>{cmd}</div>
              <div style={{ fontFamily: "monospace", fontSize: 8, color: "#334155", marginLeft: 6 }}>{desc}</div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
