#!/usr/bin/env node
/**
 * ClipStudio V2 Headless Autonomous Worker (`scripts/run-clipper.mjs`)
 *
 * Connects to the ClipStudio V2 authenticated control plane (`CLIPSTUDIO_API_BASE` +
 * `CLIPSTUDIO_WORKER_TOKEN`) to inspect queued jobs, check local FFmpeg capabilities,
 * and optionally run safe compliance / render cycles without bypassing ASK gates.
 */

import { execFileSync } from "node:child_process";

const BASE_URL = (process.env.CLIPSTUDIO_API_BASE || "http://127.0.0.1:3000").replace(/\/+$/, "");
const WORKER_TOKEN = process.env.CLIPSTUDIO_WORKER_TOKEN || "";
const DRY_RUN = process.argv.includes("--dry-run") || process.env.DRY_RUN === "true";

function headers() {
  const h = { "Content-Type": "application/json" };
  if (WORKER_TOKEN) h.Authorization = `Bearer ${WORKER_TOKEN}`;
  return h;
}

function probeLocalFfmpeg() {
  try {
    const out = execFileSync("ffmpeg", ["-version"], { encoding: "utf8", timeout: 5000 });
    return out.split(/\r?\n/)[0] || "ffmpeg available";
  } catch {
    return "ffmpeg unavailable";
  }
}

async function apiGet(path) {
  const res = await fetch(`${BASE_URL}${path}`, { headers: headers() });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(`${path} failed (${res.status}): ${json?.error?.message || "unknown error"}`);
  }
  return json.data;
}

async function apiPost(path, body = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok && res.status !== 202) {
    throw new Error(`${path} failed (${res.status}): ${json?.error?.message || "unknown error"}`);
  }
  return json?.data;
}

async function main() {
  const summary = {
    startedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    dryRun: DRY_RUN,
    ffmpeg: probeLocalFfmpeg(),
    health: null,
    queuedJobs: 0,
    checkedClips: 0,
    notes: [],
  };

  summary.health = await apiGet("/api/health");

  if (!WORKER_TOKEN) {
    summary.notes.push("CLIPSTUDIO_WORKER_TOKEN not set; health check only.");
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const jobsData = await apiGet("/api/system/jobs");
  const jobs = jobsData.jobs || [];
  summary.queuedJobs = jobs.filter((j) => j.status === "queued").length;

  const clipsData = await apiGet("/api/clips");
  const clips = clipsData.clips || [];
  summary.checkedClips = clips.length;

  if (!DRY_RUN && clips[0]) {
    const preflight = await apiPost("/api/brain/mcp/call", {
      name: "run_compliance_preflight",
      arguments: { clipId: clips[0].id },
    });
    summary.notes.push(`Compliance preflight on ${clips[0].id}: ${preflight?.execution?.summary || "done"}`);
  } else {
    summary.notes.push("Dry-run complete (no mutations triggered).");
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
});
