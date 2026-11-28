import type {
  AuditActor,
  SponsorBuyoutInput,
  SponsorBuyoutResult,
} from "../../../shared/types";
import { getBrainPolicy } from "../../ai/promptCompiler";
import { writeAuditLog } from "../auth/audit";

const WHITELIST_UPLIFT_PCT: Record<SponsorBuyoutInput["whitelistingDays"], number> = {
  0: 0,
  30: 35,
  90: 75,
  365: 160,
};

const EXCLUSIVITY_UPLIFT_PCT: Record<SponsorBuyoutInput["exclusivityDays"], number> = {
  0: 0,
  30: 40,
  90: 85,
  180: 135,
  365: 200,
};

export function calculateSponsorBuyout(
  input: SponsorBuyoutInput,
  actor: AuditActor = "user",
  userId?: string
): SponsorBuyoutResult {
  const reach = Math.max(1000, input.organicReachBaseline);
  const bundleCount = Math.max(1, input.bundleCount || 1);
  const pricingBasis = input.pricingBasis || "flat_fee";

  const unitBaseUsd =
    pricingBasis === "cpm"
      ? Math.round((reach / 1000) * (input.baseCpmUsd ?? 24))
      : Math.round(input.baseFlatFeeUsd ?? Math.max(450, (reach / 1000) * 22));

  const grossDeliverablesUsd = unitBaseUsd * bundleCount;
  const bundleDiscountPct = bundleCount >= 5 ? 15 : bundleCount >= 3 ? 10 : 0;
  const netDeliverablesUsd = Math.round(grossDeliverablesUsd * (1 - bundleDiscountPct / 100));

  const whitelistPct = WHITELIST_UPLIFT_PCT[input.whitelistingDays] ?? 0;
  const whitelistUsd = Math.round(netDeliverablesUsd * (whitelistPct / 100));

  const rawFootagePct = input.rawFootageBuyout ? 55 : 0;
  const rawFootageUsd = Math.round(netDeliverablesUsd * (rawFootagePct / 100));

  const exclusivityPct = EXCLUSIVITY_UPLIFT_PCT[input.exclusivityDays] ?? 0;
  const exclusivityUsd = Math.round(netDeliverablesUsd * (exclusivityPct / 100));

  const recommendedCounterUsd = Math.round(
    netDeliverablesUsd + whitelistUsd + rawFootageUsd + exclusivityUsd
  );
  const walkAwayFloorUsd = Math.round(recommendedCounterUsd * 0.82);
  const anchorAskUsd = Math.round(recommendedCounterUsd * 1.24);
  const effectiveCpmUsd = Number(
    ((recommendedCounterUsd / (reach * bundleCount)) * 1000).toFixed(2)
  );

  const policy = getBrainPolicy();
  const brandLabel = input.brandName?.trim() || "your team";
  const scopeParts: string[] = [
    `${bundleCount}x native short-form integration${bundleCount > 1 ? "s" : ""} (${reach.toLocaleString()} avg organic reach/drop)`,
  ];
  if (input.whitelistingDays > 0) {
    scopeParts.push(`${input.whitelistingDays}-day paid-ad whitelisting/Spark usage`);
  }
  if (input.rawFootageBuyout) {
    scopeParts.push("full raw footage + multi-cut buyout");
  }
  if (input.exclusivityDays > 0) {
    scopeParts.push(`${input.exclusivityDays}-day category exclusivity`);
  }

  const negotiationScript = [
    `Subject: Re: ${input.brandName?.trim() || "Creator"} Partnership Scope & Rights`,
    ``,
    `Hi ${brandLabel} — appreciate the brief. Based on our ${reach.toLocaleString()} organic reach baseline and ${policy.brandVoicePersona} distribution specs, we price organic production separately from commercial ad rights.`,
    ``,
    `For ${scopeParts.join(" + ")}, our standard package rate is $${anchorAskUsd.toLocaleString()} (all-in $${effectiveCpmUsd.toFixed(2)} effective CPM). If we lock deliverables this week, we can meet at $${recommendedCounterUsd.toLocaleString()} net.`,
    ``,
    `If budget is capped closer to $${walkAwayFloorUsd.toLocaleString()}, we can trim ${input.exclusivityDays > 0 ? "category exclusivity" : input.whitelistingDays > 0 ? "whitelisting duration" : "deliverable count"} while keeping full FTC/ASA disclosure and tracked /go attribution intact.`,
  ].join("\n");

  const lineItems: SponsorBuyoutResult["lineItems"] = [
    {
      label: `Base Production (${bundleCount}x ${pricingBasis === "cpm" ? "CPM" : "Flat Fee"})`,
      amountUsd: netDeliverablesUsd,
      detail:
        bundleDiscountPct > 0
          ? `$${unitBaseUsd.toLocaleString()}/post × ${bundleCount} (${bundleDiscountPct}% bundle discount)`
          : `$${unitBaseUsd.toLocaleString()}/post × ${bundleCount}`,
    },
    {
      label: `Paid-Ad Whitelisting (${input.whitelistingDays}d)`,
      amountUsd: whitelistUsd,
      detail: whitelistPct > 0 ? `+${whitelistPct}% commercial ad amplification rights` : "Not included",
    },
    {
      label: "Raw Footage Buyout",
      amountUsd: rawFootageUsd,
      detail: input.rawFootageBuyout ? "+55% unedited source & perpetual cutdowns" : "Not included",
    },
    {
      label: `Category Exclusivity (${input.exclusivityDays}d)`,
      amountUsd: exclusivityUsd,
      detail: exclusivityPct > 0 ? `+${exclusivityPct}% competitor category lock` : "Non-exclusive",
    },
  ];

  writeAuditLog({
    actor,
    action: "sponsor_buyout_calculated",
    entityType: "sponsor",
    entityId: input.brandName?.trim() || "calculator",
    status: "executed",
    details: {
      walkAwayFloorUsd,
      recommendedCounterUsd,
      anchorAskUsd,
      effectiveCpmUsd,
      userId: userId ?? null,
    },
  });

  return {
    lineItems,
    walkAwayFloorUsd,
    recommendedCounterUsd,
    anchorAskUsd,
    effectiveCpmUsd,
    bundleDiscountPct,
    brandVoiceUsed: `${policy.brandVoicePersona} — ${policy.brandVoiceTone}`,
    negotiationScript,
    calculatedAt: new Date().toISOString(),
  };
}
