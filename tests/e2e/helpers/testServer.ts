import { execFile, spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface IsolatedTestServer {
  baseUrl: string;
  port: number;
  tempDir: string;
  dbPath: string;
  stop: () => Promise<void>;
}

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Could not resolve free TCP port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForHealth(baseUrl: string, logsRef: () => string): Promise<void> {
  const deadline = Date.now() + 25_000;
  let lastError = "unknown";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        const json = (await res.json()) as { ok?: boolean; data?: { sqliteWalMode?: boolean } };
        if (json.ok && json.data?.sqliteWalMode) {
          return;
        }
        lastError = `Unexpected health payload: ${JSON.stringify(json)}`;
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(
    `ClipStudio test server failed health check at ${baseUrl} (${lastError}). Logs:\n${logsRef()}`
  );
}

async function killProcessTree(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || !child.pid) return;

  const exitPromise = new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
    setTimeout(resolve, 4000);
  });

  if (process.platform === "win32") {
    try {
      await execFileAsync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        timeout: 5000,
      });
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        // Ignore if already exited
      }
    }
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // Ignore if already exited
    }
  }

  await exitPromise;
}

async function removeDirWithRetries(dirPath: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true });
      }
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
    }
  }
}

export async function startIsolatedTestServer(suiteName: string): Promise<IsolatedTestServer> {
  const safeSuite = suiteName.replace(/[^a-zA-Z0-9_-]/g, "-");
  const port = await findFreePort();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `clipstudio-e2e-${safeSuite}-`));
  const dbPath = path.join(tempDir, "clipstudio.db");
  const rootDir = process.cwd();
  const tsxCli = path.resolve(rootDir, "node_modules", "tsx", "dist", "cli.mjs");

  const sessionSecret = crypto.randomBytes(32).toString("hex");
  const vaultMasterKey = crypto.randomBytes(32).toString("hex");
  const baseUrl = `http://127.0.0.1:${port}`;

  const logs: string[] = [];
  const child = spawn(process.execPath, [tsxCli, path.join("src", "server", "index.ts")], {
    cwd: rootDir,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      CLIPSTUDIO_DB_PATH: dbPath,
      CLIPSTUDIO_SKIP_V1_IMPORT: "true",
      SESSION_SECRET: sessionSecret,
      VAULT_MASTER_KEY: vaultMasterKey,
    },
  });

  child.stdout?.on("data", (chunk: Buffer) => {
    logs.push(chunk.toString("utf8"));
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    logs.push(chunk.toString("utf8"));
  });

  try {
    await waitForHealth(baseUrl, () => logs.join(""));
  } catch (err) {
    await killProcessTree(child);
    await removeDirWithRetries(tempDir);
    throw err;
  }

  return {
    baseUrl,
    port,
    tempDir,
    dbPath,
    stop: async () => {
      await killProcessTree(child);
      await removeDirWithRetries(tempDir);
    },
  };
}
