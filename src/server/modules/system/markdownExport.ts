import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import JSZip from "jszip";
import type { AuditActor, BackupManifestRecord, MarkdownExportResult } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  backupsManifest,
  clippingBounties,
  missions,
  playbookRules,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { resolveStorageDirs } from "./backupsService";

export async function exportMarkdownKnowledge(
  actor: AuditActor = "user",
  userId?: string
): Promise<MarkdownExportResult> {
  const { exportsDir } = resolveStorageDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const exportDir = path.join(exportsDir, `knowledge-${stamp}`);
  fs.mkdirSync(exportDir, { recursive: true });

  const rules = db.select().from(playbookRules).all();
  const feedback = db.select().from(trainingFeedback).all();
  const offers = db.select().from(affiliateOffers).all();
  const bounties = db.select().from(clippingBounties).all();
  const missionRows = db.select().from(missions).all();

  const filesMap: Record<string, string> = {
    "README.md": `# ClipStudio V2 Knowledge Export\n\nGenerated: ${new Date().toISOString()}\n\n- Playbook Rules: ${rules.length}\n- Swipe & Feedback Entries: ${feedback.length}\n- Affiliate Offers: ${offers.length}\n- Clipping Bounties: ${bounties.length}\n- Missions: ${missionRows.length}\n`,
    "playbook-rules.md": [
      "# SelfMem Playbook Rules",
      "",
      ...rules.map(
        (r) =>
          `## [${r.status}] ${r.domain}${r.niche ? ` / ${r.niche}` : ""}${r.isAntiPattern ? " (ANTI-PATTERN)" : ""}\n- **Rule:** ${r.ruleText}\n- **Confidence:** ${r.confidenceScore} · **Samples:** ${r.sampleSize} · **Lift:** ${r.liftPct}%\n- **Rationale:** ${r.rationale || "n/a"}\n`
      ),
    ].join("\n"),
    "swipe-file.md": [
      "# Swipe File & Training Feedback",
      "",
      ...feedback.map(
        (f) =>
          `## ${f.entryType} (${f.domain || "general"})\n${f.contentText}\n${f.userNote ? `- **Note:** ${f.userNote}` : ""}\n`
      ),
    ].join("\n"),
    "affiliate-vault.md": [
      "# Dual-Track Affiliate Vault",
      "",
      ...offers.map(
        (o) =>
          `## ${o.partnerName} (${o.track})\n- **Payout:** ${o.payoutModel} · **Commission:** ${o.commissionPct}% · **EPC:** $${o.estEpcUsd} · **12m LTV:** $${o.est12mLtvUsd}\n- **Hook:** ${o.offerHook}\n- **URL:** ${o.destinationUrl}\n`
      ),
    ].join("\n"),
    "clipping-bounties.md": [
      "# Paid Clipping Bounties",
      "",
      ...bounties.map(
        (b) =>
          `## ${b.brandName} (${b.platform})\n- **CPM:** $${b.cpmRateUsd} · **Pool:** $${b.totalBudgetUsd} · **Max/Clip:** $${b.maxPayoutPerClipUsd}\n- **Rules:** ${b.complianceRules || b.requiredHashtagsOrLogo || "Standard"}\n`
      ),
    ].join("\n"),
    "mission-logs.md": [
      "# Autonomous Mission Logs",
      "",
      ...missionRows.map(
        (m) =>
          `## ${m.id} (${m.status})\n- **Prompt:** ${m.prompt}\n- **Niche:** ${m.nicheFocus || "general"} · **Stage:** ${m.currentStageIndex}/12\n- **Learned Updates:** ${(m.learnedUpdatesJson || []).join("; ") || "None"}\n`
      ),
    ].join("\n"),
  };

  const zip = new JSZip();
  const writtenFiles: string[] = [];
  for (const [name, content] of Object.entries(filesMap)) {
    const filePath = path.join(exportDir, name);
    fs.writeFileSync(filePath, content, "utf8");
    zip.file(name, content);
    writtenFiles.push(name);
  }

  const zipPath = path.join(exportsDir, `knowledge-${stamp}.zip`);
  const zipBuf = await zip.generateAsync({ type: "nodebuffer" });
  fs.writeFileSync(zipPath, zipBuf);

  const hash = crypto.createHash("sha256");
  hash.update(zipBuf);
  const sha256 = hash.digest("hex");
  const id = `bak_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(backupsManifest)
    .values({
      id,
      backupType: "markdown_export",
      filePath: zipPath,
      sizeBytes: zipBuf.length,
      sha256,
      notes: `Markdown bundle (${writtenFiles.length} files) for Obsidian/Git/NotebookLM`,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "knowledge_markdown_exported",
    entityType: "backup",
    entityId: id,
    status: "executed",
    details: { exportDir, zipPath, fileCount: writtenFiles.length, userId: userId ?? null },
  });

  const row = db.select().from(backupsManifest).where(eq(backupsManifest.id, id)).get()!;
  const manifest: BackupManifestRecord = {
    id: row.id,
    backupType: row.backupType as BackupManifestRecord["backupType"],
    filePath: row.filePath,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    notes: row.notes,
    createdAt: row.createdAt,
  };

  return { manifest, exportDir, zipPath, files: writtenFiles };
}
