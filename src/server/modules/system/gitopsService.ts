import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import type { GitOpsStatusSummary } from "../../../shared/types";

const execFileAsync = promisify(execFile);

async function runGitReadOnly(args: string[]): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd: process.cwd(),
      timeout: 5000,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout.trim();
  } catch {
    return "";
  }
}

const GRADUATION_FILES = [
  "litestream.yml",
  "Dockerfile",
  "docker-compose.vps.yml",
  "scripts/windows-worker.ps1",
  "pipeline.config.json",
];

export async function getGitOpsStatus(): Promise<GitOpsStatusSummary> {
  const [branchRaw, statusRaw, logRaw, diffStatRaw] = await Promise.all([
    runGitReadOnly(["rev-parse", "--abbrev-ref", "HEAD"]),
    runGitReadOnly(["status", "--short"]),
    runGitReadOnly(["log", "-n", "15", "--pretty=format:%h|%ad|%an|%s", "--date=short"]),
    runGitReadOnly(["diff", "--stat"]),
  ]);

  const statusLines = statusRaw ? statusRaw.split(/\r?\n/).filter(Boolean) : [];
  const recentCommits = logRaw
    ? logRaw
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const [hash = "", date = "", author = "", ...subjectParts] = line.split("|");
          return { hash, date, author, subject: subjectParts.join("|") };
        })
    : [];

  const rootDir = process.cwd();
  const graduationPack = GRADUATION_FILES.map((relPath) => {
    const full = path.join(rootDir, relPath);
    const exists = fs.existsSync(full);
    return {
      path: relPath,
      exists,
      content: exists ? fs.readFileSync(full, "utf8").slice(0, 8000) : "",
    };
  });

  return {
    branch: branchRaw || "v2-rebuild",
    clean: statusLines.length === 0,
    statusLines,
    recentCommits,
    diffStat: diffStatRaw || "Working tree diff summary clean",
    graduationPack,
  };
}
