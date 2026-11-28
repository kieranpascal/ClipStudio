import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { and, desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  BackupManifestRecord,
  BackupRestoreResult,
  BackupSnapshotResult,
  BackupType,
} from "../../../shared/types";
import { db, dbPath, sqlite } from "../../db/client";
import { approvalGates, backupsManifest } from "../../db/schema";
import { resolveInsideBoundary } from "../../middleware/pathSafety";
import { writeAuditLog } from "../auth/audit";
export { exportMarkdownKnowledge } from "./markdownExport";

export function resolveStorageDirs(): { dataDir: string; backupsDir: string; exportsDir: string } {
  const dataDir =
    dbPath === ":memory:" ? path.join(process.cwd(), "data") : path.dirname(path.resolve(dbPath));
  const backupsDir = path.join(dataDir, "backups");
  const exportsDir = path.join(dataDir, "exports");
  fs.mkdirSync(backupsDir, { recursive: true });
  fs.mkdirSync(exportsDir, { recursive: true });
  return { dataDir, backupsDir, exportsDir };
}

function mapManifestRow(row: typeof backupsManifest.$inferSelect): BackupManifestRecord {
  return {
    id: row.id,
    backupType: row.backupType as BackupType,
    filePath: row.filePath,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    notes: row.notes,
    createdAt: row.createdAt,
  };
}

export function listBackupsManifest(limit = 40): BackupManifestRecord[] {
  return db
    .select()
    .from(backupsManifest)
    .orderBy(desc(backupsManifest.createdAt))
    .limit(limit)
    .all()
    .map(mapManifestRow);
}

function sha256File(filePath: string): string {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function pruneRetentionSnapshots(): number {
  const allLocal = db
    .select()
    .from(backupsManifest)
    .where(eq(backupsManifest.backupType, "local_sqlite"))
    .orderBy(desc(backupsManifest.createdAt))
    .all();

  const keepIds = new Set<string>();
  const keptDailyDates = new Set<string>();
  const keptWeeklyKeys = new Set<string>();
  const nowMs = Date.now();

  for (const row of allLocal) {
    if ((row.notes || "").toLowerCase().includes("pre-restore")) {
      keepIds.add(row.id);
      continue;
    }
    const createdMs = Date.parse(row.createdAt) || nowMs;
    const ageDays = (nowMs - createdMs) / 86_400_000;
    const dayKey = row.createdAt.slice(0, 10);

    if (ageDays <= 7 && keptDailyDates.size < 7) {
      if (!keptDailyDates.has(dayKey) || keepIds.size < 7) {
        keptDailyDates.add(dayKey);
        keepIds.add(row.id);
        continue;
      }
    }
    const weekKey = `${row.createdAt.slice(0, 7)}-w${Math.ceil(Number(row.createdAt.slice(8, 10) || 1) / 7)}`;
    if (keptWeeklyKeys.size < 4 && !keptWeeklyKeys.has(weekKey)) {
      keptWeeklyKeys.add(weekKey);
      keepIds.add(row.id);
    }
  }

  let pruned = 0;
  for (const row of allLocal) {
    if (keepIds.has(row.id)) continue;
    try {
      if (fs.existsSync(row.filePath)) fs.unlinkSync(row.filePath);
    } catch {
      // Ignore unlink error if file already moved
    }
    db.delete(backupsManifest).where(eq(backupsManifest.id, row.id)).run();
    pruned += 1;
  }
  return pruned;
}

export function createAtomicSnapshot(
  input?: { notes?: string },
  actor: AuditActor = "user",
  userId?: string
): BackupSnapshotResult {
  const { backupsDir } = resolveStorageDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const snapshotPath = path.join(backupsDir, `clipstudio-${stamp}.db`);

  sqlite.prepare("VACUUM INTO ?").run(snapshotPath);

  const probe = new Database(snapshotPath, { readonly: true });
  let integrityCheck = "unknown";
  try {
    integrityCheck = String(probe.pragma("integrity_check", { simple: true }));
  } finally {
    probe.close();
  }
  if (integrityCheck.toLowerCase() !== "ok") {
    throw new Error(`Snapshot integrity check failed: ${integrityCheck}`);
  }

  const sizeBytes = fs.statSync(snapshotPath).size;
  const sha256 = sha256File(snapshotPath);
  const id = `bak_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(backupsManifest)
    .values({
      id,
      backupType: "local_sqlite",
      filePath: snapshotPath,
      sizeBytes,
      sha256,
      notes: input?.notes?.trim() || "Atomic SQLite VACUUM INTO snapshot",
      createdAt: now,
    })
    .run();

  const prunedCount = pruneRetentionSnapshots();

  writeAuditLog({
    actor,
    action: "backup_snapshot_created",
    entityType: "backup",
    entityId: id,
    status: "executed",
    details: { filePath: snapshotPath, sizeBytes, sha256, prunedCount, userId: userId ?? null },
  });

  return {
    manifest: mapManifestRow(db.select().from(backupsManifest).where(eq(backupsManifest.id, id)).get()!),
    integrityCheck,
    prunedCount,
  };
}

export async function restoreBackupSnapshot(
  backupId: string,
  input: { confirmRestore?: boolean; requireApprovalGate?: boolean; approvedGateId?: string },
  actor: AuditActor = "user",
  userId?: string
): Promise<BackupRestoreResult> {
  const row = db.select().from(backupsManifest).where(eq(backupsManifest.id, backupId)).get();
  if (!row) throw new Error(`Backup "${backupId}" not found.`);
  if (row.backupType !== "local_sqlite") {
    throw new Error("Only local_sqlite snapshots can be restored into the live database.");
  }

  const { backupsDir } = resolveStorageDirs();
  const resolved = resolveInsideBoundary(backupsDir, row.filePath);
  if (!resolved || !fs.existsSync(resolved)) {
    throw new Error("Snapshot file is missing or outside the backups directory.");
  }

  // Enforce ASK gate if triggered by AI/MCP or explicitly flagged
  if (actor !== "user" || input.requireApprovalGate) {
    const gateOk = input.approvedGateId
      ? Boolean(
          db
            .select()
            .from(approvalGates)
            .where(
              and(
                eq(approvalGates.id, input.approvedGateId),
                eq(approvalGates.toolName, "restore_backup_snapshot"),
                inArray(approvalGates.status, ["approved", "edited_approved"])
              )
            )
            .get()
        )
      : false;
    if (!gateOk) {
      const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
      const previewSummary = `Restore SQLite database from snapshot ${backupId} (${path.basename(resolved)})`;
      db.insert(approvalGates)
        .values({
          id: gateId,
          missionId: null,
          copilotThreadId: null,
          toolName: "restore_backup_snapshot",
          toolArgsJson: { backupId },
          previewSummary,
          estCostUsd: 0,
          status: "pending",
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        })
        .run();

      writeAuditLog({
        actor,
        action: "approval_gate_created",
        entityType: "approval_gate",
        entityId: gateId,
        status: "awaiting_approval",
        details: { toolName: "restore_backup_snapshot", backupId, userId: userId ?? null },
      });

      return {
        status: "awaiting_approval",
        approvalGate: {
          id: gateId,
          toolName: "restore_backup_snapshot",
          previewSummary,
          status: "pending",
        },
      };
    }
  }

  if (!input.confirmRestore && actor === "user") {
    throw new Error("Set confirmRestore=true to restore the live SQLite database.");
  }

  const src = new Database(resolved, { readonly: true });
  try {
    const check = String(src.pragma("integrity_check", { simple: true }));
    if (check.toLowerCase() !== "ok") {
      throw new Error(`Snapshot integrity check failed before restore: ${check}`);
    }

    const safety = createAtomicSnapshot(
      { notes: `Pre-restore safety snapshot before restoring ${backupId}` },
      actor,
      userId
    );

    await src.backup(dbPath);

    // Ensure pre-restore safety manifest & restored record remain visible in manifest after backup overwrite
    db.insert(backupsManifest)
      .values({
        id: safety.manifest.id,
        backupType: safety.manifest.backupType,
        filePath: safety.manifest.filePath,
        sizeBytes: safety.manifest.sizeBytes,
        sha256: safety.manifest.sha256,
        notes: safety.manifest.notes,
        createdAt: safety.manifest.createdAt,
      })
      .onConflictDoNothing()
      .run();

    writeAuditLog({
      actor,
      action: "backup_restored",
      entityType: "backup",
      entityId: backupId,
      status: "executed",
      details: {
        restoredFromPath: resolved,
        safetySnapshotId: safety.manifest.id,
        userId: userId ?? null,
      },
    });

    return {
      status: "restored",
      restoredFromId: backupId,
      safetySnapshotId: safety.manifest.id,
    };
  } finally {
    src.close();
  }
}

export function resolveBackupDownloadPath(backupId: string): { filePath: string; filename: string } | null {
  const row = db.select().from(backupsManifest).where(eq(backupsManifest.id, backupId)).get();
  if (!row) return null;
  const { backupsDir, exportsDir } = resolveStorageDirs();
  const resolved =
    resolveInsideBoundary(backupsDir, row.filePath) ||
    resolveInsideBoundary(exportsDir, row.filePath);
  if (!resolved || !fs.existsSync(resolved)) return null;
  return { filePath: resolved, filename: path.basename(resolved) };
}
