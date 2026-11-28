import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  RevenueWizardId,
  RevenueWizardSpec,
  RevenueWizardStepPreview,
  UgcPackRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import { ugcPacks } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export const REVENUE_WIZARD_CATALOG: RevenueWizardSpec[] = [
  {
    id: "affiliate_sprint",
    title: "1. Money-Backward Affiliate Sprint",
    subtitle: "Offer -> 3 Trial Hooks -> Micro Lead Magnet -> /lp + /go -> Cut Studio Clip",
    outcome: "Ready-to-render affiliate clip + /lm cheat sheet + draft /lp & /go funnel stack.",
    workspacesTouched: ["Affiliates", "Research", "Content Studio", "Publish"],
    supportsAutoMode: true,
  },
  {
    id: "bounty_hunter",
    title: "2. Paid Clipping Bounty Hunter",
    subtitle: "Active Whop/Content Rewards pool -> Verify logos/hashtags/CPM cap -> Multi-hook clip",
    outcome: "Compliant multi-hook bounty clip with required brand tags & #ad disclosure.",
    workspacesTouched: ["Affiliates", "Content Studio", "Publish"],
    supportsAutoMode: true,
  },
  {
    id: "comment_to_dm",
    title: "3. Comment-to-DM Lead Machine",
    subtitle: "Offer + Keyword (e.g. KIT) -> Mid-Clip CTA + DM Trigger + /lm + /lp + Day-0 Drip",
    outcome: "Live keyword DM trigger + Lead Magnet + draft /lp + Day-0 Sandbox email preview.",
    workspacesTouched: ["Affiliates", "Content Studio", "Research"],
    supportsAutoMode: true,
  },
  {
    id: "resurrection_geoclone",
    title: "4. Viral Resurrection & Geo-Clone",
    subtitle: "High-EPC stalled clip or proven winner -> 3 Trial Hooks OR DE/FR/ES/JP/BR clones",
    outcome: "3 fresh Trial Reel variants or localized multi-language clips + geo-routed /go links.",
    workspacesTouched: ["Content Studio", "Publish", "Affiliates"],
    supportsAutoMode: true,
  },
  {
    id: "brand_ugc_pack",
    title: "5. Brand UGC & Paid-Ad Creative Pack",
    subtitle: "3 Hooks × 2 Bodies × 2 CTAs + Usage Rights / Exclusivity / Buyout + /ugc/:token",
    outcome: "Shareable /ugc/:token brand pack with pricing calculators & expiry tracking.",
    workspacesTouched: ["Affiliates", "Content Studio", "Experiments"],
    supportsAutoMode: true,
  },
];

export function buildGuidedSteps(wizardId: RevenueWizardId): RevenueWizardStepPreview[] {
  switch (wizardId) {
    case "affiliate_sprint":
      return [
        { stepNumber: 1, title: "Select Recurring/Quick-Trend Offer", detail: "Anchor on highest-EPC active offer", gateMode: "AUTO" },
        { stepNumber: 2, title: "Reverse-Engineer 3 Trial Hooks", detail: "Generate 3 visually & audio-distinct hooks", gateMode: "AUTO" },
        { stepNumber: 3, title: "Generate /lm Lead Magnet & Draft /lp", detail: "Build printable cheat sheet & bridge draft", gateMode: "AUTO" },
        { stepNumber: 4, title: "Publish Live /lp & Schedule", detail: "Requires operator ASK sign-off before live traffic", gateMode: "ASK" },
      ];
    case "bounty_hunter":
      return [
        { stepNumber: 1, title: "Pick Active Bounty Pool", detail: "Verify remaining pool budget & max payout cap", gateMode: "AUTO" },
        { stepNumber: 2, title: "Verify Hashtags & Logo Rules", detail: "Inject required hashtags & #ad compliance", gateMode: "AUTO" },
        { stepNumber: 3, title: "Generate Multi-Hook Bounty Clip", detail: "Create compliant clip + 3 Trial Reel hooks", gateMode: "AUTO" },
      ];
    case "comment_to_dm":
      return [
        { stepNumber: 1, title: "Configure Trigger Keyword", detail: "Create keyword DM matcher with tracked /lp link", gateMode: "AUTO" },
        { stepNumber: 2, title: "Build /lm + Draft /lp + Day-0 Drip", detail: "Wire instant Sandbox email welcome", gateMode: "AUTO" },
        { stepNumber: 3, title: "Inject Mid-Clip CTA", detail: "Place comment keyword prompt at 62% inflection", gateMode: "AUTO" },
      ];
    case "resurrection_geoclone":
      return [
        { stepNumber: 1, title: "Scan High-EPC & Proven Winners", detail: "Find stalled high-EPC or geo-cloneable clips", gateMode: "AUTO" },
        { stepNumber: 2, title: "Fork Trial Hooks or Localize", detail: "Generate DE/FR/ES/JP/BR tracks + /go geo routes", gateMode: "AUTO" },
      ];
    case "brand_ugc_pack":
      return [
        { stepNumber: 1, title: "Generate 3×2×2 Modular Matrix", detail: "3 Hooks × 2 Proof Bodies × 2 Direct CTAs", gateMode: "AUTO" },
        { stepNumber: 2, title: "Calculate Usage Rights & Buyout", detail: "Compute +35% usage, +50% exclusivity, expiry alert", gateMode: "AUTO" },
        { stepNumber: 3, title: "Publish Shareable /ugc/:token", detail: "Render brand-ready preview card", gateMode: "AUTO" },
      ];
  }
}

function mapUgcRow(row: typeof ugcPacks.$inferSelect): UgcPackRecord {
  return {
    id: row.id,
    token: row.token,
    brandName: row.brandName,
    niche: row.niche,
    productName: row.productName,
    linkedOfferId: row.linkedOfferId,
    hooks: (row.hooksJson || []) as UgcPackRecord["hooks"],
    bodies: (row.bodiesJson || []) as UgcPackRecord["bodies"],
    ctas: (row.ctasJson || []) as UgcPackRecord["ctas"],
    baseRateUsd: row.baseRateUsd,
    usageRightsPct: row.usageRightsPct,
    exclusivityPct: row.exclusivityPct,
    buyoutUsd: row.buyoutUsd,
    usageRightsExpiresAt: row.usageRightsExpiresAt,
    status: row.status as UgcPackRecord["status"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listUgcPacks(): UgcPackRecord[] {
  return db.select().from(ugcPacks).orderBy(desc(ugcPacks.createdAt)).all().map(mapUgcRow);
}

export function findUgcPackByToken(token: string): UgcPackRecord | null {
  const clean = token.trim();
  if (!clean) return null;
  const row = db.select().from(ugcPacks).where(eq(ugcPacks.token, clean)).get();
  return row ? mapUgcRow(row) : null;
}

export function createUgcPackRecord(
  input: {
    brandName: string;
    productName: string;
    niche: string;
    linkedOfferId: string | null;
    baseRateUsd: number;
  },
  actor: AuditActor,
  userId?: string
): { id: string; token: string; buyoutUsd: number } {
  const usageRightsPct = 35;
  const exclusivityPct = 50;
  const buyoutUsd = Math.round(
    input.baseRateUsd * (1 + (usageRightsPct + exclusivityPct) / 100)
  );
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 90 * 86_400_000).toISOString();
  const token = `ugc_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const id = `ugcp_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;

  const hooks = [
    { id: "h1", label: "Hook 1 · Pattern Interrupt", angle: "Time-saved proof", scriptFirst3s: `Stop spending 4 hours editing when ${input.productName} finishes it in 9 minutes.` },
    { id: "h2", label: "Hook 2 · Contrarian Claim", angle: "Myth buster", scriptFirst3s: `Nobody tells creators why ${input.brandName} converts 3x better than manual workflows.` },
    { id: "h3", label: "Hook 3 · POV Demo", angle: "Over-the-shoulder", scriptFirst3s: `Watch what happens when I run our ${input.productName} workflow live on a raw clip.` },
  ];
  const bodies = [
    { id: "b1", label: "Body A · Screen Telemetry Demo", scriptBody: `Show 3 fast cuts of ${input.productName} solving the #1 bottleneck with side-by-side retention metrics.` },
    { id: "b2", label: "Body B · Problem -> Fix -> Outcome", scriptBody: `Contrast the messy manual spreadsheet vs 1-click ${input.brandName} setup with concrete ROI numbers.` },
  ];
  const ctas = [
    { id: "c1", label: "CTA 1 · Direct Trial Offer", scriptCta: `Tap below to try ${input.brandName} free today (#ad).` },
    { id: "c2", label: "CTA 2 · Comment Keyword", scriptCta: `Comment "PACK" and we will DM you the exact ${input.brandName} starter kit (#ad).` },
  ];

  db.insert(ugcPacks)
    .values({
      id,
      token,
      brandName: input.brandName,
      niche: input.niche,
      productName: input.productName,
      linkedOfferId: input.linkedOfferId,
      hooksJson: hooks,
      bodiesJson: bodies,
      ctasJson: ctas,
      baseRateUsd: input.baseRateUsd,
      usageRightsPct,
      exclusivityPct,
      buyoutUsd,
      usageRightsExpiresAt: expiresAt,
      status: "shared",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    })
    .run();

  writeAuditLog({
    actor,
    action: "ugc_pack_created",
    entityType: "ugc_pack",
    entityId: id,
    status: "executed",
    details: { token, brandName: input.brandName, buyoutUsd, userId: userId ?? null },
  });

  return { id, token, buyoutUsd };
}
