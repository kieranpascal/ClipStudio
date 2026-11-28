import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { and, desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  IntelligenceBriefingRecord,
} from "../../../shared/types";
import { db, resolveDataDir } from "../../db/client";
import {
  approvalGates,
  clipMediaAssets,
  intelligenceBriefings,
  narrativeClusters,
  playbookRules,
  policyRadarAlerts,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret } from "../auth/service";
import { getSaasLaunchRadar } from "../omnibus/connectorsService";
import { issuePocketCeoApprovalToken } from "../system/pocketCeoTokenService";
import { validateOutboundWebhookUrl } from "../system/webhookSafety";

function mapBriefingRow(row: typeof intelligenceBriefings.$inferSelect): IntelligenceBriefingRecord {
  return {
    id: row.id,
    cadence: row.cadence as "daily" | "weekly",
    title: row.title,
    markdownContent: row.markdownContent,
    exportPath: row.exportPath,
    audioAssetId: row.audioAssetId ?? null,
    audioStreamUrl: row.audioAssetId ? `/api/studio/assets/${row.audioAssetId}/stream` : null,
    highlights: (row.highlightsJson || {}) as Record<string, unknown>,
    createdAt: row.createdAt,
  };
}

function synthesizeLocalBriefingWav(outDir: string, briefingId: string): {
  assetId: string;
  filePath: string;
} {
  const sampleRate = 24000;
  const durationSec = 4;
  const totalSamples = sampleRate * durationSec;
  const buf = Buffer.alloc(44 + totalSamples * 2);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + totalSamples * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(totalSamples * 2, 40);

  const tones = [440, 554.37, 659.25, 523.25];
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const freq = tones[Math.min(tones.length - 1, Math.floor(t))];
    const env = Math.sin(Math.PI * (t % 1));
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.22 * env;
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  const filePath = path.join(outDir, `${briefingId}.wav`);
  fs.writeFileSync(filePath, buf);

  const assetId = `ast_brief_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(clipMediaAssets)
    .values({
      id: assetId,
      clipId: null,
      assetRole: "voiceover_wav",
      title: `Intelligence Audio Briefing (${briefingId})`,
      filePath,
      sourceUrl: null,
      license: "ClipStudio Internal $0 DSP",
      niche: "intelligence",
      metadataJson: { durationSec, sampleRate, briefingId },
      createdAt: new Date().toISOString(),
    })
    .run();

  return { assetId, filePath };
}

export function listIntelligenceBriefings(limit = 20): IntelligenceBriefingRecord[] {
  return db
    .select()
    .from(intelligenceBriefings)
    .orderBy(desc(intelligenceBriefings.createdAt))
    .limit(limit)
    .all()
    .map(mapBriefingRow);
}

export function generateIntelligenceBriefing(
  opts?: { cadence?: "daily" | "weekly"; includeAudioWav?: boolean },
  actor: AuditActor = "user",
  userId?: string
): IntelligenceBriefingRecord {
  const cadence = opts?.cadence || "daily";
  const includeAudioWav = opts?.includeAudioWav !== false;
  const now = new Date().toISOString();
  const id = `brief_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  const alerts = db.select().from(policyRadarAlerts).orderBy(desc(policyRadarAlerts.detectedAt)).limit(6).all();
  const clusters = db
    .select()
    .from(narrativeClusters)
    .orderBy(desc(narrativeClusters.sourceCount), desc(narrativeClusters.velocityScore))
    .limit(6)
    .all();
  const launches = getSaasLaunchRadar().slice(0, 4);
  const rules = db.select().from(playbookRules).orderBy(desc(playbookRules.updatedAt)).limit(12).all();
  const winners = rules.filter((r) => r.status === "proven_winner").slice(0, 4);
  const antiPatterns = rules.filter((r) => r.isAntiPattern).slice(0, 3);

  const title = `${cadence === "weekly" ? "Weekly" : "Daily"} ClipStudio Intelligence Briefing · ${now.slice(0, 10)}`;
  const markdownContent = [
    `# ${title}`,
    "",
    `*Generated at ${now} · Ready for Obsidian, NotebookLM, or Git knowledge sync.*`,
    "",
    "## 1. Platform Algorithm & Policy Shifts",
    ...(alerts.length > 0
      ? alerts.map((a) => `- **[${a.severity.toUpperCase()}] ${a.platform}:** ${a.title} — ${a.summary}`)
      : ["- No unread platform policy shifts detected; run Policy Radar Scan for updates."]),
    "",
    "## 2. Breakout Converging Trends (Multi-Source Bus)",
    ...(clusters.length > 0
      ? clusters.map(
          (c) =>
            `- **${c.title}** (\`${c.convergenceBadge}\` · ${c.sourceCount} ecosystems · velocity ${c.velocityScore})`
        )
      : ["- Run Omnibus Ingest Cycle to cluster multi-platform narratives."]),
    "",
    "## 3. New SaaS & Recurring Commission Launch Radar",
    ...launches.map(
      (l) => `- **${l.title}** — ${l.estRecurringCommissionPct}% est. recurring (~$${l.estLtvUsd} LTV)`
    ),
    "",
    "## 4. SelfMem Wins & Anti-Patterns",
    ...(winners.length > 0
      ? winners.map((w) => `- **WIN [${w.domain}]:** ${w.ruleText} (${Math.round(w.confidenceScore * 100)}% conf)`)
      : ["- Promote A/B winners in Split-Test Lab to populate proven_winner rules."]),
    ...antiPatterns.map((a) => `- **AVOID [${a.domain}]:** ${a.ruleText}`),
    "",
  ].join("\n");

  const exportDir = path.join(resolveDataDir(), "exports", "intelligence");
  fs.mkdirSync(exportDir, { recursive: true });
  const exportPath = path.join(exportDir, `${cadence}_${now.slice(0, 10)}_${id}.md`);
  fs.writeFileSync(exportPath, markdownContent, "utf8");

  let audioAssetId: string | null = null;
  if (includeAudioWav) {
    audioAssetId = synthesizeLocalBriefingWav(exportDir, id).assetId;
  }

  const highlightsJson = {
    policyAlertsCount: alerts.length,
    clustersCount: clusters.length,
    launchesCount: launches.length,
    provenWinnersCount: winners.length,
    antiPatternsCount: antiPatterns.length,
  };

  db.insert(intelligenceBriefings)
    .values({
      id,
      cadence,
      title,
      markdownContent,
      exportPath,
      audioAssetId,
      highlightsJson,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "intelligence_briefing_generated",
    entityType: "intelligence_briefing",
    entityId: id,
    status: "executed",
    details: { cadence, exportPath, audioAssetId, userId: userId ?? null },
  });

  return mapBriefingRow(
    db.select().from(intelligenceBriefings).where(eq(intelligenceBriefings.id, id)).get()!
  );
}

export async function pushBriefingToRemote(
  briefingId: string,
  input: {
    provider: "discord" | "telegram";
    dryRun?: boolean;
    approvedGateId?: string;
    gatePreVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{
  status: "dry_run_preview" | "awaiting_approval" | "dispatched";
  provider: "discord" | "telegram";
  briefingId: string;
  previewText: string;
  approvalGate?: Record<string, unknown>;
  approveToken?: string;
}> {
  const row = db
    .select()
    .from(intelligenceBriefings)
    .where(eq(intelligenceBriefings.id, briefingId))
    .get();
  if (!row) throw new Error("BRIEFING_NOT_FOUND");

  const previewText = `${row.title}\n\n${row.markdownContent.slice(0, 900)}`;
  const dryRun = input.dryRun !== false;

  if (dryRun) {
    writeAuditLog({
      actor,
      action: "briefing_remote_push_dry_run",
      entityType: "intelligence_briefing",
      entityId: briefingId,
      status: "executed",
      details: { provider: input.provider, userId: userId ?? null },
    });
    return { status: "dry_run_preview", provider: input.provider, briefingId, previewText };
  }

  const verifiedGate =
    input.gatePreVerified === true
      ? true
      : input.approvedGateId
        ? Boolean(
            db
              .select()
              .from(approvalGates)
              .where(
                and(
                  eq(approvalGates.id, input.approvedGateId),
                  inArray(approvalGates.status, ["approved", "edited_approved"])
                )
              )
              .get()
          )
        : false;

  if (!verifiedGate) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const summary = `Push Intelligence Briefing "${row.title}" live to ${input.provider}.`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "generate_intelligence_briefing",
        toolArgsJson: { pushBriefingId: briefingId, provider: input.provider, dryRun: false },
        previewSummary: summary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const tokenRec = issuePocketCeoApprovalToken({ approvalGateId: gateId, commandText: summary });
    return {
      status: "awaiting_approval",
      provider: input.provider,
      briefingId,
      previewText,
      approvalGate: { id: gateId, previewSummary: summary, status: "pending" },
      approveToken: tokenRec.tokenCode,
    };
  }

  const secretKey = input.provider === "discord" ? "DISCORD_WEBHOOK_URL" : "TELEGRAM_WEBHOOK_URL";
  const webhookUrl = getDecryptedVaultSecret(secretKey);
  if (webhookUrl) {
    const check = validateOutboundWebhookUrl(input.provider, webhookUrl);
    if (!check.ok) throw new Error(`SSRF_BLOCKED:${check.error}`);
    if (process.env.CLIPSTUDIO_OFFLINE_DISPATCH !== "true") {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      await fetch(check.normalizedUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          input.provider === "discord" ? { content: previewText } : { text: previewText }
        ),
        signal: controller.signal,
      }).catch(() => undefined);
      clearTimeout(timer);
    }
  }

  writeAuditLog({
    actor,
    action: "briefing_remote_pushed_live",
    entityType: "intelligence_briefing",
    entityId: briefingId,
    status: "executed",
    details: { provider: input.provider, userId: userId ?? null },
  });

  return { status: "dispatched", provider: input.provider, briefingId, previewText };
}
