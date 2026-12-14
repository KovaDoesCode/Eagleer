import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const pnpmCli = process.env.npm_execpath;

if (!pnpmCli) {
  throw new Error("Run this script with `pnpm dev` from the workspace root.");
}

const pnpmIsJavaScript = /\.(?:cjs|mjs|js)$/i.test(pnpmCli);
const pnpmCommand = pnpmIsJavaScript ? process.execPath : pnpmCli;
const root = fileURLToPath(new URL("../", import.meta.url));
const services = [
  {
    name: "API server",
    filter: "@workspace/api-server",
    env: { PORT: "3000" },
  },
  {
    name: "Web console",
    filter: "@workspace/eagler-console",
    env: { PORT: "5173", BASE_PATH: "/" },
  },
];

let stopping = false;
const children = [];

function stop(exitCode, signal = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill(signal);
    }
  }
}

process.on("SIGINT", () => stop(0, "SIGINT"));
process.on("SIGTERM", () => stop(0));

for (const service of services) {
  console.log(`Starting ${service.name}...`);
  const child = spawn(
    pnpmCommand,
    [
      ...(pnpmIsJavaScript ? [pnpmCli] : []),
      "--filter",
      service.filter,
      "run",
      "dev",
    ],
    {
      cwd: root,
      env: { ...process.env, ...service.env },
      shell: process.platform === "win32" && !pnpmIsJavaScript,
      stdio: "inherit",
    },
  );
  children.push(child);

  child.on("error", (error) => {
    console.error(`Failed to start ${service.name}:`, error);
    stop(1);
  });

  child.on("exit", (code, signal) => {
    if (!stopping) {
      console.error(
        `${service.name} exited${signal ? ` on ${signal}` : ` with code ${code}`}; stopping the other services.`,
      );
      stop(code ?? 1);
    }
  });
}
