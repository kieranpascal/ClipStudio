import type { AcademyMoneySimulatorResponse } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  backupsManifest,
  clippingBounties,
  clips,
  cloakedLinks,
  landingPages,
  secretsVault,
} from "../../db/schema";

const CONVERSION_TYPES = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

export function getAcademyMoneySimulator(): AcademyMoneySimulatorResponse {
  const offers = db.select().from(affiliateOffers).all();
  const activeOffers = offers.filter((o) => o.status === "active");
  const links = db.select().from(cloakedLinks).all().filter((l) => l.active);
  const pages = db.select().from(landingPages).all().filter((p) => p.active);
  const clipRows = db.select().from(clips).all();
  const bounties = db.select().from(clippingBounties).all().filter((b) => b.status === "active");
  const secrets = db.select().from(secretsVault).all();
  const backups = db.select().from(backupsManifest).all();

  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const clicksCount = events.filter(
    (e) => e.eventType === "link_click" || e.eventType === "email_click"
  ).length;
  const lpViewsCount = events.filter((e) => e.eventType === "lp_view").length;
  const optinsCount = events.filter((e) => e.eventType === "email_optin").length;
  const totalRevenueUsd = events
    .filter((e) => CONVERSION_TYPES.has(e.eventType) && e.amountUsd > 0)
    .reduce((s, e) => s + e.amountUsd, 0);

  const avgOfferEpc =
    activeOffers.length > 0
      ? activeOffers.reduce((s, o) => s + (o.estEpcUsd || 0), 0) / activeOffers.length
      : 1.4;
  const liveEpcUsd =
    clicksCount > 0 && totalRevenueUsd > 0
      ? Number((totalRevenueUsd / clicksCount).toFixed(2))
      : Number(avgOfferEpc.toFixed(2));

  const liveOptInRatePct =
    lpViewsCount > 0
      ? Number(Math.min(65, (optinsCount / lpViewsCount) * 100).toFixed(1))
      : 22.0;

  const evergreenOffers = activeOffers.filter((o) => o.est12mLtvUsd > 0);
  const live12mRecurringLtvUsd =
    evergreenOffers.length > 0
      ? Number(
          (
            evergreenOffers.reduce((s, o) => s + o.est12mLtvUsd, 0) / evergreenOffers.length
          ).toFixed(2)
        )
      : 185;

  const liveBountyCpmUsd =
    bounties.length > 0
      ? Number((bounties.reduce((s, b) => s + b.cpmRateUsd, 0) / bounties.length).toFixed(2))
      : 1.8;

  const firstDollarChecklist: AcademyMoneySimulatorResponse["firstDollarChecklist"] = [
    {
      id: "chk_vault",
      label: "Connect Secrets Vault (Gemini or Local LM Studio)",
      detail:
        secrets.length > 0
          ? `${secrets.length} encrypted secret(s) stored in AES-256-GCM Vault.`
          : "Store GEMINI_API_KEY or configure $0 local LM Studio in System.",
      completed: secrets.length > 0,
      workspaceTarget: "system",
    },
    {
      id: "chk_offer",
      label: "Activate Primary Recurring or Bounty Offer",
      detail:
        activeOffers.length > 0
          ? `${activeOffers.length} active offer(s) ready (avg 12m LTV $${live12mRecurringLtvUsd.toFixed(0)}).`
          : "Add at least 1 recurring SaaS or CPA offer in Affiliates Vault.",
      completed: activeOffers.length > 0,
      workspaceTarget: "affiliates",
    },
    {
      id: "chk_go_link",
      label: "Create Tracked /go/:slug Smart Cloaker Link",
      detail:
        links.length > 0
          ? `${links.length} active /go link(s) with geo/device & failover routing.`
          : "Mint your first tracked /go/:slug link in Affiliates & Funnels.",
      completed: links.length > 0,
      workspaceTarget: "affiliates",
    },
    {
      id: "chk_lp_page",
      label: "Publish High-Converting /lp/:slug Bridge Page",
      detail:
        pages.length > 0
          ? `${pages.length} active /lp bridge page(s) capturing owned subscribers.`
          : "Create a /lp/:slug opt-in bridge page to own your audience.",
      completed: pages.length > 0,
      workspaceTarget: "affiliates",
    },
    {
      id: "chk_clip",
      label: "Prepare & Compliance-Check First Short Clip",
      detail:
        clipRows.length > 0
          ? `${clipRows.length} clip(s) in Content Studio / Publish Queue.`
          : "Generate or import your first vertical clip in Content Studio.",
      completed: clipRows.length > 0,
      workspaceTarget: "studio",
    },
    {
      id: "chk_snapshot",
      label: "Create Verified 3-2-1 SQLite Backup Snapshot",
      detail:
        backups.length > 0
          ? `${backups.length} verified VACUUM INTO snapshot(s) protected.`
          : "Take a 1-click VACUUM INTO snapshot in System Backups.",
      completed: backups.length > 0,
      workspaceTarget: "system",
    },
  ];

  const completedCount = firstDollarChecklist.filter((c) => c.completed).length;
  const checklistCompletionPct = Math.round(
    (completedCount / firstDollarChecklist.length) * 100
  );

  return {
    isInteractiveSimulation: true,
    simulationDisclaimer:
      "Interactive What-If Simulator — slider outputs are modeled projections seeded from your live SQLite EPC, Opt-In Rate, 12m LTV, and Bounty CPM baselines.",
    liveBaselines: {
      liveEpcUsd,
      liveOptInRatePct,
      live12mRecurringLtvUsd,
      liveBountyCpmUsd,
      activeOffersCount: activeOffers.length,
      activeLinksCount: links.length,
      liveClicksCount: clicksCount,
    },
    firstDollarChecklist,
    checklistCompletionPct,
  };
}
