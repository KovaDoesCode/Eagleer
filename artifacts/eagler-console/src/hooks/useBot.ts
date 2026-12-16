import { useState, useEffect, useRef, useCallback } from "react";
import { BOT_CONFIG } from "@/config/botConfig";

export type BotStatus = "disconnected" | "connecting" | "connected" | "error";

export interface BotState {
  status: BotStatus;
  host?: string;
  port?: number;
  username?: string;
  position?: { x: number; y: number; z: number };
  health?: number;
  food?: number;
  players?: string[];
  proxyEnabled?: boolean;
}

export interface BotConnectionRequest {
  protocol: "minecraft" | "eagler";
  host: string;
  port: number;
  username: string;
  version?: string;
  secure?: boolean;
  proxyUrl?: string;
}

export interface LogEntry {
  id: number;
  level: "info" | "warn" | "error" | "success";
  message: string;
  timestamp: Date;
}

export interface BotHook {
  status: BotStatus;
  state: BotState;
  logs: LogEntry[];
  connected: boolean;
  sendCommand: (cmd: string) => void;
  sendConnection: (request: BotConnectionRequest) => void;
  clearLogs: () => void;
}

let logIdCounter = 0;

export function getWebSocketUrl() {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}${BOT_CONFIG.transport.websocketPath}`;
}

export function useBot(enabled = true): BotHook {
  const [state, setState] = useState<BotState>({ status: "disconnected" });
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationRef = useRef(0);

  const addLog = useCallback(
    (level: LogEntry["level"], message: string) => {
      const entry: LogEntry = {
        id: ++logIdCounter,
        level,
        message,
        timestamp: new Date(),
      };
      setLogs((prev) => [...prev.slice(-BOT_CONFIG.runtime.maxLogEntries), entry]);
    },
    []
  );

  const connect = useCallback((generation: number) => {
    if (generationRef.current !== generation) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(getWebSocketUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      if (generationRef.current !== generation) return;
      addLog("success", "Console connected to server.");
    };

    ws.onmessage = (ev) => {
      if (generationRef.current !== generation) return;
      try {
        const msg = JSON.parse(ev.data);
        switch (msg.type) {
          case "log":
            addLog(msg.level as LogEntry["level"], msg.message);
            break;
          case "state":
            setState(msg.data as BotState);
            break;
          case "clear":
            setLogs([]);
            break;
          case "chat":
            addLog("info", msg.message);
            break;
        }
      } catch {}
    };

    ws.onclose = () => {
      if (generationRef.current !== generation) return;
      addLog("warn", "Console disconnected. Reconnecting in 3s...");
      reconnectRef.current = setTimeout(() => {
        reconnectRef.current = null;
        connect(generation);
      }, BOT_CONFIG.runtime.reconnectDelayMs);
    };

    ws.onerror = () => {
      if (generationRef.current !== generation) return;
      addLog("error", "WebSocket error. Check server connection.");
    };
  }, [addLog]);

  useEffect(() => {
    if (!enabled) return;
    const generation = ++generationRef.current;
    connect(generation);
    return () => {
      generationRef.current += 1;
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      reconnectRef.current = null;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect, enabled]);

  const sendCommand = useCallback((cmd: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "command", command: cmd }));
    } else {
      addLog("error", "Not connected to the console server. Reconnect and try again.");
    }
  }, [addLog]);

  const sendConnection = useCallback((request: BotConnectionRequest) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      addLog("error", "Not connected to the console server. Reconnect and try again.");
      return;
    }
    wsRef.current.send(JSON.stringify({ type: "connect", ...request }));
  }, [addLog]);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return {
    status: state.status,
    state,
    logs,
    connected: state.status === "connected",
    sendCommand,
    sendConnection,
    clearLogs,
  };
}
