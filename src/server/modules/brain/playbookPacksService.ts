import type {
  AuditActor,
  InstallPlaybookPackResponse,
  PlaybookDomain,
  PlaybookPackId,
  PlaybookPackSpec,
  PlaybookRuleRecord,
} from "../../../shared/types";
import { addPlaybookRule, listPlaybookRules } from "../../ai/selfMem";
import { writeAuditLog } from "../auth/audit";

interface PackRuleTemplate {
  domain: PlaybookDomain;
  niche: string;
  platform: string;
  ruleText: string;
  confidenceScore: number;
  rationale: string;
}

interface PackDefinition extends PlaybookPackSpec {
  rules: PackRuleTemplate[];
}

const PACK_CATALOG: Record<PlaybookPackId, PackDefinition> = {
  recurring_saas_affiliate: {
    id: "recurring_saas_affiliate",
    name: "Recurring SaaS Affiliate Pack",
    description:
      "Proven hooks, 62% mid-clip bridge CTAs, and Comment-to-DM lead capture rules for 30% MRR SaaS offers.",
    ruleCount: 4,
    rules: [
      {
        domain: "hook",
        niche: "tech-ai",
        platform: "YouTube Shorts",
        ruleText:
          "[SaaS MRR] Open with exact monthly bill saved or hours reclaimed in <= 5 words over UI proof.",
        confidenceScore: 0.78,
        rationale: "Starter domain hypothesis from Recurring SaaS Affiliate Pack.",
      },
      {
        domain: "cta_placement",
        niche: "tech-ai",
        platform: "YouTube Shorts",
        ruleText:
          "[SaaS MRR] Place soft /lm checklist bridge at 58–70% watch duration before end-card link (#ad).",
        confidenceScore: 0.76,
        rationale: "Starter domain hypothesis from Recurring SaaS Affiliate Pack.",
      },
      {
        domain: "affiliate_offer",
        niche: "tech-ai",
        platform: "YouTube Shorts",
        ruleText:
          "[SaaS MRR] Prioritize 25–40% recurring commission offers with >= 60-day cookie windows over one-off CPA.",
        confidenceScore: 0.81,
        rationale: "Starter domain hypothesis from Recurring SaaS Affiliate Pack.",
      },
      {
        domain: "template",
        niche: "tech-ai",
        platform: "YouTube Shorts",
        ruleText:
          "[SaaS MRR] Use split-stack screen proof + 1.8s kinetic stat overlays avoiding bottom 260px UI zone.",
        confidenceScore: 0.74,
        rationale: "Starter domain hypothesis from Recurring SaaS Affiliate Pack.",
      },
    ],
  },
  clipping_bounties: {
    id: "clipping_bounties",
    name: "Paid Clipping Bounties Pack",
    description:
      "High-velocity pacing, watermark/brand-compliance guards, and pool-cap routing rules for Whop/CPM bounties.",
    ruleCount: 4,
    rules: [
      {
        domain: "hook",
        niche: "gaming",
        platform: "TikTok",
        ruleText:
          "[Bounty CPM] Trigger audio+visual pattern interrupt at 0.0s and 2.2s to lock early scroll retention.",
        confidenceScore: 0.77,
        rationale: "Starter domain hypothesis from Paid Clipping Bounties Pack.",
      },
      {
        domain: "template",
        niche: "podcasts",
        platform: "TikTok",
        ruleText:
          "[Bounty CPM] Apply platform uniqueness mutator and brand watermark in upper-safe zone (>= 180px from top).",
        confidenceScore: 0.75,
        rationale: "Starter domain hypothesis from Paid Clipping Bounties Pack.",
      },
      {
        domain: "affiliate_offer",
        niche: "gaming",
        platform: "TikTok",
        ruleText:
          "[Bounty CPM] Never queue bounty clips when remaining pool budget is < 15% without a fallback /go offer.",
        confidenceScore: 0.79,
        rationale: "Starter domain hypothesis from Paid Clipping Bounties Pack.",
      },
      {
        domain: "posting_slot",
        niche: "gaming",
        platform: "TikTok",
        ruleText:
          "[Bounty CPM] Stagger multi-platform drops by 4 hours and verify >60s Creator Rewards duration when eligible.",
        confidenceScore: 0.72,
        rationale: "Starter domain hypothesis from Paid Clipping Bounties Pack.",
      },
    ],
  },
  ugc_brand_deals: {
    id: "ugc_brand_deals",
    name: "UGC Brand Deals & Buyouts Pack",
    description:
      "3x2x2 modular hook/body/CTA rules, usage-rights pricing anchors, and ASA/FTC disclosure compliance.",
    ruleCount: 4,
    rules: [
      {
        domain: "hook",
        niche: "finance",
        platform: "Instagram Reels",
        ruleText:
          "[UGC Pack] Deliver 3 visually distinct 0–3s openings (POV problem, receipt proof, contrarian myth) per brief.",
        confidenceScore: 0.8,
        rationale: "Starter domain hypothesis from UGC Brand Deals Pack.",
      },
      {
        domain: "cta_placement",
        niche: "finance",
        platform: "Instagram Reels",
        ruleText:
          "[UGC Pack] Pair mid-roll benefit demo with explicit #ad Paid Partnership banner and clear end CTA.",
        confidenceScore: 0.77,
        rationale: "Starter domain hypothesis from UGC Brand Deals Pack.",
      },
      {
        domain: "template",
        niche: "tech-ai",
        platform: "Instagram Reels",
        ruleText:
          "[UGC Pack] Maintain first-frame luminance contrast >= 65/100 so mobile thumbnails pop in dark feeds.",
        confidenceScore: 0.75,
        rationale: "Starter domain hypothesis from UGC Brand Deals Pack.",
      },
      {
        domain: "affiliate_offer",
        niche: "finance",
        platform: "Instagram Reels",
        ruleText:
          "[UGC Pack] Quote base rate + 35% 90-day paid usage + 50% category exclusivity multiplier on every pack.",
        confidenceScore: 0.82,
        rationale: "Starter domain hypothesis from UGC Brand Deals Pack.",
      },
    ],
  },
};

export function listPlaybookPacks(): PlaybookPackSpec[] {
  return Object.values(PACK_CATALOG).map(({ id, name, description, ruleCount }) => ({
    id,
    name,
    description,
    ruleCount,
  }));
}

export function installPlaybookPack(
  packId: PlaybookPackId,
  actor: AuditActor = "user",
  userId?: string
): InstallPlaybookPackResponse {
  const pack = PACK_CATALOG[packId];
  if (!pack) {
    throw new Error(`Unknown playbook pack "${packId}"`);
  }

  const existing = listPlaybookRules();
  const existingKeys = new Set(
    existing.map((r) => `${r.domain}::${r.ruleText.trim().toLowerCase()}`)
  );

  const insertedRules: PlaybookRuleRecord[] = [];
  let skippedExistingCount = 0;

  for (const tpl of pack.rules) {
    const key = `${tpl.domain}::${tpl.ruleText.trim().toLowerCase()}`;
    if (existingKeys.has(key)) {
      skippedExistingCount += 1;
      continue;
    }
    const created = addPlaybookRule(
      {
        domain: tpl.domain,
        niche: tpl.niche,
        platform: tpl.platform,
        ruleText: tpl.ruleText,
        confidenceScore: tpl.confidenceScore,
        sampleSize: 1,
        status: "hypothesis",
        rationale: tpl.rationale,
      },
      actor,
      userId
    );
    existingKeys.add(key);
    insertedRules.push(created);
  }

  writeAuditLog({
    actor,
    action: "playbook_pack_installed",
    entityType: "playbook_pack",
    entityId: packId,
    status: "executed",
    details: {
      packName: pack.name,
      insertedCount: insertedRules.length,
      skippedExistingCount,
      userId: userId ?? null,
    },
  });

  return {
    packId: pack.id,
    packName: pack.name,
    insertedRules,
    skippedExistingCount,
    totalPackRules: pack.rules.length,
  };
}
