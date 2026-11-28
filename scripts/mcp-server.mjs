#!/usr/bin/env node
/**
 * ClipStudio V2 Unified MCP Server (`scripts/mcp-server.mjs`)
 *
 * Dynamically exposes all >=24 unified tools from `/api/brain/mcp/tools` over
 * MCP stdio JSON-RPC using scoped Bearer token authentication (`CLIPSTUDIO_MCP_TOKEN`)
 * and enforcing server-side ASK approval gates.
 */

import readline from "node:readline";

const BASE_URL = (
  process.env.CLIPSTUDIO_API_BASE ||
  process.env.CLIPFORGE_BASE_URL ||
  "http://127.0.0.1:3000"
).replace(/\/+$/, "");

const MCP_TOKEN = process.env.CLIPSTUDIO_MCP_TOKEN || "";

function buildHeaders() {
  const headers = { "Content-Type": "application/json" };
  if (MCP_TOKEN) {
    headers.Authorization = `Bearer ${MCP_TOKEN}`;
  }
  return headers;
}

async function fetchToolCatalog() {
  const res = await fetch(`${BASE_URL}/api/brain/mcp/tools`, {
    method: "GET",
    headers: buildHeaders(),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || !payload.ok) {
    const msg = payload?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Failed to load ClipStudio MCP tools: ${msg}`);
  }
  return payload.data.tools || [];
}

async function callUnifiedTool(name, args = {}) {
  const res = await fetch(`${BASE_URL}/api/brain/mcp/call`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ name, arguments: args }),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok && res.status !== 202) {
    const msg = payload?.error?.message || `HTTP ${res.status}`;
    throw new Error(`MCP tool "${name}" failed: ${msg}`);
  }
  if (!payload || !payload.ok) {
    throw new Error(payload?.error?.message || `MCP tool "${name}" failed`);
  }
  return payload.data.execution;
}

function writeResponse(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}

function writeError(id, code, message) {
  process.stdout.write(
    JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n"
  );
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  try {
    if (req.method === "initialize") {
      writeResponse(req.id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "clipstudio-v2-mcp", version: "2.0.0" },
      });
    } else if (req.method === "notifications/initialized") {
      return;
    } else if (req.method === "ping") {
      writeResponse(req.id, {});
    } else if (req.method === "tools/list") {
      const tools = await fetchToolCatalog();
      writeResponse(req.id, { tools });
    } else if (req.method === "tools/call") {
      const name = req.params?.name;
      const args = req.params?.arguments || {};
      const execution = await callUnifiedTool(name, args);
      writeResponse(req.id, {
        content: [{ type: "text", text: JSON.stringify(execution, null, 2) }],
        isError: execution?.status === "failed",
      });
    } else if (req.id !== undefined) {
      writeError(req.id, -32601, `Method not found: ${req.method}`);
    }
  } catch (err) {
    if (req.id !== undefined) {
      writeError(req.id, -32000, err instanceof Error ? err.message : String(err));
    }
  }
});
