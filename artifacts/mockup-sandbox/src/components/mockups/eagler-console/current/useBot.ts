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
  clearLogs: () => void;
}

export function useBot(): BotHook {
  const timestamp = new Date();
  const logs: LogEntry[] = [
    { id: 1, level: "success", message: "Console connected to server.", timestamp },
    { id: 2, level: "info", message: "Logged in as BuilderBot", timestamp },
    { id: 3, level: "info", message: "Spawned in world.", timestamp },
    { id: 4, level: "info", message: "12 players online", timestamp },
  ];
  return {
    status: "connected",
    state: {
      status: "connected",
      host: "play.example.net",
      port: 25565,
      username: "BuilderBot",
      position: { x: 128, y: 64, z: -42 },
      health: 18,
      food: 20,
      players: ["BuilderBot", "Alex", "CreeperHunter", "PixelFox"],
    },
    logs,
    connected: true,
    sendCommand: () => undefined,
    clearLogs: () => undefined,
  };
}
