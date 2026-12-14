import { useRef, useEffect, useState, useCallback, type KeyboardEvent } from "react";
import type { BotHook, LogEntry } from "./useBot";

const COMMANDS = [
  "help", "connect-eagler", "connect", "disconnect", "chat", "say",
  "move forward", "move back", "move left", "move right",
  "walk forward", "walk back", "walk left", "walk right", "stopwalk",
  "jump", "sneak", "sneak off", "uncrouch",
  "look", "lookd",
  "attack", "respawn",
  "players", "inventory", "inv", "status", "clear",
  "skin", "skinclear",
  "ping", "pingeagler",
];

// ── Classic (retro green) log line ────────────────────────────────────────────
function ClassicLogLine({ entry }: { entry: LogEntry }) {
  const colorMap: Record<LogEntry["level"], string> = {
    info: "text-green-300",
    warn: "text-yellow-400",
    error: "text-red-400",
    success: "text-emerald-400",
  };
  const prefixMap: Record<LogEntry["level"], string> = {
    info: "  ", warn: "⚠ ", error: "✗ ", success: "✓ ",
  };
  const ts = entry.timestamp.toLocaleTimeString("en-US", {
    hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  return (
    <div className={`leading-5 whitespace-pre-wrap break-all text-xs font-mono ${colorMap[entry.level]}`}>
      <span className="text-green-800 select-none mr-2">{ts}</span>
      <span className="text-green-700 select-none">{prefixMap[entry.level]}</span>
      <span>{entry.message}</span>
    </div>
  );
}

// ── Modern log line ───────────────────────────────────────────────────────────
const LEVEL_STYLE: Record<LogEntry["level"], {
  bar: string; text: string; icon: string; glow: string; rowBg: string;
}> = {
  info:    { bar: "#38bdf8", text: "#bae6fd", icon: "›", glow: "rgba(56,189,248,0.25)", rowBg: "rgba(56,189,248,0.04)" },
  warn:    { bar: "#fbbf24", text: "#fde68a", icon: "⚠", glow: "rgba(251,191,36,0.25)",  rowBg: "rgba(251,191,36,0.04)"  },
  error:   { bar: "#f87171", text: "#fca5a5", icon: "✕", glow: "rgba(248,113,113,0.3)",  rowBg: "rgba(248,113,113,0.05)" },
  success: { bar: "#4ade80", text: "#86efac", icon: "✓", glow: "rgba(74,222,128,0.3)",   rowBg: "rgba(74,222,128,0.05)"  },
};

function ModernLogLine({ entry }: { entry: LogEntry }) {
  const s = LEVEL_STYLE[entry.level];
  const ts = entry.timestamp.toLocaleTimeString("en-US", {
    hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  return (
    <div
      className="flex items-start gap-0 group"
      style={{ background: s.rowBg, borderLeft: `2px solid ${s.bar}`, boxShadow: `inset 2px 0 8px ${s.glow}` }}
    >
      {/* Timestamp */}
      <span
        className="select-none flex-shrink-0 px-2 py-0.5 text-right"
        style={{ color: "#334155", fontSize: "10px", fontFamily: "monospace", minWidth: 64 }}
      >
        {ts}
      </span>
      {/* Icon */}
      <span
        className="flex-shrink-0 px-1 py-0.5 select-none font-bold"
        style={{ color: s.bar, fontSize: "11px", minWidth: 18, textShadow: `0 0 8px ${s.bar}` }}
      >
        {s.icon}
      </span>
      {/* Message */}
      <span
        className="py-0.5 pr-3 break-all whitespace-pre-wrap leading-5"
        style={{ color: s.text, fontSize: "12px", fontFamily: "'Menlo','Monaco','Consolas',monospace" }}
      >
        {entry.message}
      </span>
    </div>
  );
}

// ── Terminal component ────────────────────────────────────────────────────────
interface TerminalProps {
  bot: BotHook;
  classicMode: boolean;
  onToggleClassic: () => void;
}

export function Terminal({ bot, classicMode, onToggleClassic }: TerminalProps) {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggIdx, setSuggIdx] = useState(0);
  const [focused, setFocused] = useState(false);
  const logListRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const logList = logListRef.current;
    if (logList) logList.scrollTop = logList.scrollHeight;
  }, [bot.logs]);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const getSuggestions = useCallback((val: string) => {
    if (!val.trim()) return [];
    return COMMANDS.filter((c) => c.toLowerCase().startsWith(val.toLowerCase()));
  }, []);

  const handleInputChange = (val: string) => {
    setInput(val);
    setSuggestions(getSuggestions(val));
    setSuggIdx(0);
    setHistIdx(-1);
  };

  const submit = () => {
    const cmd = input.trim();
    if (!cmd) return;
    setHistory((prev) => [cmd, ...prev].slice(0, 100));
    setHistIdx(-1);
    setSuggestions([]);

    if (cmd.toLowerCase() === "old") {
      onToggleClassic();
      setInput("");
      return;
    }
    if (cmd.toLowerCase() === "clear") {
      bot.clearLogs();
      bot.sendCommand(cmd);
    } else {
      bot.sendCommand(cmd);
    }
    setInput("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (suggestions.length > 0 && input !== suggestions[suggIdx]) {
        setInput(suggestions[suggIdx] + " ");
        setSuggestions([]);
      } else { submit(); }
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      if (suggestions.length > 0) { setInput(suggestions[suggIdx] + " "); setSuggestions([]); }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (suggestions.length > 0) { setSuggIdx((i) => Math.max(0, i - 1)); }
      else { const n = Math.min(histIdx + 1, history.length - 1); setHistIdx(n); setInput(history[n] || ""); }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (suggestions.length > 0) { setSuggIdx((i) => Math.min(suggestions.length - 1, i + 1)); }
      else { const n = histIdx - 1; setHistIdx(n); setInput(n < 0 ? "" : history[n] || ""); }
      return;
    }
    if (e.key === "Escape") { setSuggestions([]); setInput(""); }
  };

  // ── Classic mode ─────────────────────────────────────────────────────────
  if (classicMode) {
    return (
      <div
        className="flex flex-col flex-1 overflow-hidden cursor-text"
        style={{ background: "#0d0d0d" }}
        onClick={() => inputRef.current?.focus()}
      >
        <div ref={logListRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-0.5">
          <div className="text-green-700 text-xs mb-3 border-b border-green-900/30 pb-2 font-mono">
            ┌─ Eagleer V3 — Yessir ─────────────────────────────┐
          </div>
          {bot.logs.map((entry) => <ClassicLogLine key={entry.id} entry={entry} />)}
        </div>
        <div className="border-t border-green-900/40 px-4 py-2 relative" style={{ background: "#0a0a0a" }}>
          {suggestions.length > 0 && (
            <div className="absolute bottom-full left-4 mb-1 bg-[#111] border border-green-900/60 rounded text-xs max-h-40 overflow-y-auto z-10 min-w-48">
              {suggestions.map((s, i) => (
                <div
                  key={s}
                  className={`px-3 py-1 cursor-pointer font-mono ${i === suggIdx ? "bg-green-900/40 text-green-300" : "text-green-700 hover:bg-green-900/20"}`}
                  onMouseDown={(e) => { e.preventDefault(); setInput(s + " "); setSuggestions([]); inputRef.current?.focus(); }}
                >
                  {s}
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-green-600 select-none flex-shrink-0 font-mono text-sm">
              {bot.connected ? "bot" : "~"}@eagler:~$
            </span>
            <input
              ref={inputRef}
              type="text" value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 bg-transparent outline-none text-green-300 placeholder-green-900 caret-green-400 font-mono text-sm"
              placeholder="Type a command..."
              autoComplete="off" autoCapitalize="off" spellCheck={false}
            />
          </div>
        </div>
      </div>
    );
  }

  // ── Modern mode ───────────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col flex-1 overflow-hidden"
      style={{ background: "#04060f" }}
      onClick={() => inputRef.current?.focus()}
    >
      {/* Scanlines overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.03]"
        style={{
          backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, #fff 2px, #fff 3px)",
          backgroundSize: "100% 3px",
        }}
      />

      {/* Log area */}
      <div ref={logListRef} className="flex-1 overflow-y-auto py-2 relative z-10 space-y-px">
        {/* Welcome banner */}
        <div
          className="px-4 py-3 mb-1 select-none"
          style={{
            background: "linear-gradient(90deg, rgba(74,222,128,0.08) 0%, transparent 100%)",
            borderLeft: "2px solid #4ade80",
            boxShadow: "inset 2px 0 12px rgba(74,222,128,0.15)",
          }}
        >
          <div style={{ color: "#4ade80", fontSize: 10, fontFamily: "monospace", textShadow: "0 0 12px #4ade80", letterSpacing: 2 }}>
            ╔═══════════════════════════════════════╗
          </div>
          <div style={{ color: "#86efac", fontSize: 10, fontFamily: "monospace", letterSpacing: 1 }}>
            ║  Eagleer  ·  DREAM_XD                 ║
          </div>
          <div style={{ color: "#4ade80", fontSize: 10, fontFamily: "monospace", textShadow: "0 0 12px #4ade80", letterSpacing: 2 }}>
            ╚═══════════════════════════════════════╝
          </div>
        </div>
        {bot.logs.map((entry) => <ModernLogLine key={entry.id} entry={entry} />)}
      </div>

      {/* Input area */}
      <div className="relative z-10 px-3 py-3" style={{ background: "rgba(4,6,15,0.95)" }}>
        {/* Autocomplete */}
        {suggestions.length > 0 && (
          <div
            className="absolute bottom-full left-3 mb-2 overflow-y-auto z-20"
            style={{
              background: "rgba(4,8,20,0.92)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(56,189,248,0.25)",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(56,189,248,0.08)",
              borderRadius: 6,
              maxHeight: 180,
              minWidth: 240,
            }}
          >
            {suggestions.map((s, i) => (
              <div
                key={s}
                onMouseDown={(e) => { e.preventDefault(); setInput(s + " "); setSuggestions([]); inputRef.current?.focus(); }}
                style={{
                  padding: "5px 12px",
                  cursor: "pointer",
                  fontFamily: "monospace",
                  fontSize: 11,
                  color: i === suggIdx ? "#38bdf8" : "#475569",
                  background: i === suggIdx ? "rgba(56,189,248,0.10)" : "transparent",
                  borderLeft: i === suggIdx ? "2px solid #38bdf8" : "2px solid transparent",
                  textShadow: i === suggIdx ? "0 0 8px #38bdf8" : "none",
                }}
              >
                {s}
              </div>
            ))}
          </div>
        )}

        {/* Input bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(16px)",
            border: focused
              ? "1px solid rgba(56,189,248,0.5)"
              : "1px solid rgba(255,255,255,0.08)",
            borderRadius: 6,
            padding: "6px 12px",
            boxShadow: focused
              ? "0 0 0 2px rgba(56,189,248,0.12), 0 4px 24px rgba(0,0,0,0.5)"
              : "0 4px 24px rgba(0,0,0,0.4)",
            transition: "border-color 0.15s, box-shadow 0.15s",
          }}
        >
          {/* Prompt */}
          <span
            style={{
              fontFamily: "monospace",
              fontSize: 12,
              color: bot.connected ? "#4ade80" : "#475569",
              textShadow: bot.connected ? "0 0 8px #4ade80" : "none",
              flexShrink: 0,
              letterSpacing: 1,
              userSelect: "none",
            }}
          >
            {bot.connected ? "bot" : "~"}
            <span style={{ color: "#334155" }}>@</span>
            <span style={{ color: "#38bdf8", textShadow: "0 0 8px #38bdf8" }}>eagler</span>
            <span style={{ color: "#334155" }}>:~</span>
            <span style={{ color: "#7c3aed", textShadow: "0 0 8px #7c3aed" }}>$</span>
          </span>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "#e2e8f0",
              fontFamily: "monospace",
              fontSize: 12,
              caretColor: "#38bdf8",
              letterSpacing: 0.3,
            }}
            placeholder="Type a command... (Tab autocomplete · ↑↓ history)"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />

          <button
            onClick={submit}
            style={{
              flexShrink: 0,
              background: "rgba(56,189,248,0.12)",
              border: "1px solid rgba(56,189,248,0.25)",
              borderRadius: 4,
              color: "#38bdf8",
              fontFamily: "monospace",
              fontSize: 10,
              padding: "3px 10px",
              cursor: "pointer",
              textShadow: "0 0 8px #38bdf8",
              boxShadow: "0 0 12px rgba(56,189,248,0.15)",
              letterSpacing: 1,
              transition: "background 0.1s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(56,189,248,0.22)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(56,189,248,0.12)")}
          >
            Enter (pussy)
          </button>
        </div>
      </div>
    </div>
  );
}
