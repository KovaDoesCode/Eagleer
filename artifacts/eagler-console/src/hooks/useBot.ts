import { useState, useEffect, useRef, useCallback } from "react";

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

const WS_URL = (() => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host = window.location.host;
  return `${proto}//${host}${base.replace(/^\//, "/")}/ws`;
})();

export function useBot(): BotHook {
  const [state, setState] = useState<BotState>({ status: "disconnected" });
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addLog = useCallback(
    (level: LogEntry["level"], message: string) => {
      const entry: LogEntry = {
        id: ++logIdCounter,
        level,
        message,
        timestamp: new Date(),
      };
      setLogs((prev) => [...prev.slice(-500), entry]);
    },
    []
  );

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      addLog("success", "Console connected to server.");
    };

    ws.onmessage = (ev) => {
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
      addLog("warn", "Console disconnected. Reconnecting in 3s...");
      reconnectRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      addLog("error", "WebSocket error. Check server connection.");
    };
  }, [addLog]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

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
