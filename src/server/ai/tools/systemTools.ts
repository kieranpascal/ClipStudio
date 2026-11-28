import { z } from "zod";
import {
  createAtomicSnapshot,
  exportMarkdownKnowledge,
  restoreBackupSnapshot,
} from "../../modules/system/backupsService";
import { dispatchRemoteSlashCommand } from "../../modules/system/remoteOpsService";
import type { ToolDefinition } from "./types";

export const SYSTEM_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  create_atomic_backup_snapshot: {
    name: "create_atomic_backup_snapshot",
    label: "Create Atomic SQLite Snapshot",
    category: "system",
    description: "Run an immediate SQLite VACUUM INTO snapshot, verify integrity, and log to backups_manifest.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      notes: z.string().trim().max(240).optional(),
    }),
    formatPreview: (args) => `Create verified SQLite VACUUM INTO snapshot (${args.notes || "manual"}).`,
    execute: async (args, ctx) => {
      const res = createAtomicSnapshot({ notes: args.notes }, ctx.actor, ctx.userId);
      return {
        summary: `Created verified snapshot ${res.manifest.id} (${res.manifest.sizeBytes} bytes, sha256=${res.manifest.sha256?.slice(0, 12)}...).`,
        output: res,
      };
    },
  },
  export_markdown_knowledge: {
    name: "export_markdown_knowledge",
    label: "Export Markdown Knowledge Bundle",
    category: "system",
    description: "Export Playbook Rules, Swipe File, Affiliate Vault, Bounties, and Missions to Markdown + ZIP.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Export SelfMem Playbook, Swipe File, Affiliates, Bounties & Missions to Markdown/ZIP.",
    execute: async (_args, ctx) => {
      const res = await exportMarkdownKnowledge(ctx.actor, ctx.userId);
      return {
        summary: `Exported ${res.files.length} Markdown knowledge files + ZIP (${res.manifest.id}).`,
        output: res,
      };
    },
  },
  restore_backup_snapshot: {
    name: "restore_backup_snapshot",
    label: "Restore SQLite Snapshot",
    category: "system",
    description: "Restore live SQLite DB from a verified snapshot after creating a pre-restore safety backup. Always ASK-gated.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      backupId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) => `Restore live SQLite database from snapshot ${args.backupId}.`,
    execute: async (args, ctx) => {
      const res = await restoreBackupSnapshot(
        args.backupId,
        { confirmRestore: true, approvedGateId: ctx.approvedGateId },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Restored SQLite from snapshot ${args.backupId} (safety backup ${res.safetySnapshotId || "created"}).`,
        output: res,
      };
    },
  },
  dispatch_remote_slash_command: {
    name: "dispatch_remote_slash_command",
    label: "Dispatch Remote Slash Command",
    category: "system",
    description: "Execute a Discord/Telegram/WhatsApp slash command (/status, /roi, /top10, /mission, /approve, /backup).",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      platform: z.enum(["discord", "telegram", "whatsapp"]).optional().default("discord"),
      command: z.string().trim().min(1).max(300),
    }),
    formatPreview: (args) => `Run remote ${args.platform ?? "discord"} command "${args.command}".`,
    execute: async (args, ctx) => {
      const res = await dispatchRemoteSlashCommand(args, ctx.userId);
      return {
        summary: res.entry.summary,
        output: res,
      };
    },
  },
};
