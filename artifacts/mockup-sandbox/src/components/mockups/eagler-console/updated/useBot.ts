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

export function useBot(): BotHook {
  const timestamp = new Date();
  return {
    status: "disconnected",
    state: { status: "disconnected" },
    logs: [
      { id: 1, level: "success", message: "Console connected to server.", timestamp },
      { id: 2, level: "info", message: "Type help in the terminal to browse commands.", timestamp },
    ],
    connected: false,
    sendCommand: () => undefined,
    sendConnection: () => undefined,
    clearLogs: () => undefined,
  };
}
