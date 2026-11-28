import type { WorkspaceId } from "./common";

export interface DmTriggerVariantRecord {
  id: string;
  triggerId: string;
  label: string;
  dmMessageBody: string;
  ctaPath: string | null;
  exposures: number;
  conversions: number;
  revenueUsd: number;
  conversionRatePct: number;
  active: boolean;
  createdAt: string;
}

export interface DmVariantSliceRow {
  contextKey: string;
  platform: string;
  geoCountry: string;
  deviceType: string;
  armId: string;
  variantLabel: string;
  exposures: number;
  conversions: number;
  revenueUsd: number;
  conversionRatePct: number;
  fallbackState: "active_slice" | "blended_prior" | "global_fallback";
}

export type WatchdogProbeEntityType =
  | "cloaked_link"
  | "affiliate_offer"
  | "clipping_bounty"
  | "ugc_pack";

export type WatchdogHealthVerdict =
  | "healthy"
  | "degraded"
  | "broken_failover_ready";

export interface WatchdogProbeLogRecord {
  id: string;
  entityType: WatchdogProbeEntityType;
  entityId: string;
  targetUrl: string;
  httpStatus: number | null;
  latencyMs: number;
  healthVerdict: WatchdogHealthVerdict;
  autoHealed: boolean;
  checkedAt: string;
}

export interface WatchdogProbeRunResponse {
  dryRun: boolean;
  probedCount: number;
  brokenCount: number;
  degradedCount: number;
  healthyCount: number;
  logs: WatchdogProbeLogRecord[];
}

export interface WatchdogAutoHealResult {
  status: "healed" | "awaiting_approval";
  entityType: "cloaked_link" | "clipping_bounty" | "affiliate_offer";
  entityId: string;
  fallbackOffer?: {
    id: string;
    partnerName: string;
    estEpcUsd: number;
  };
  healedLinkIds: string[];
  summary: string;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
}

export interface UpsellTriggerEventRecord {
  id: string;
  ladderId: string;
  subscriberId: string;
  triggerEventType: "conversion_initial" | "no_click_downsell";
  routedOfferId: string;
  deliveryId: string | null;
  status: string;
  createdAt: string;
}

export interface LeadMagnetAnalyticsItem {
  id: string;
  slug: string;
  title: string;
  views: number;
  ctaClicks: number;
  ctaCtrPct: number;
  goClicks: number;
  conversions: number;
  revenueUsd: number;
  variantAViews: number;
  variantAClicks: number;
  variantACtrPct: number;
  variantBViews: number;
  variantBClicks: number;
  variantBCtrPct: number;
  variantBLiftPct: number;
  splitTestEnabled: boolean;
  headlineVariantB: string | null;
  ctaVariantB: string | null;
}

export interface LeadMagnetAnalyticsSummary {
  totalMagnets: number;
  splitTestingCount: number;
  totalViews: number;
  totalCtaClicks: number;
  avgCtaCtrPct: number;
  totalGoClicks: number;
  lmToGoLiftPct: number;
}

export interface LeadMagnetAnalyticsResponse {
  items: LeadMagnetAnalyticsItem[];
  summary: LeadMagnetAnalyticsSummary;
  generatedAt: string;
}

export interface ConversionFunnelStageMetric {
  stageKey:
    | "dm_triggers"
    | "lead_magnets"
    | "bridge_pages"
    | "email_optins"
    | "primary_clicks"
    | "upsell_downsell_recovery"
    | "net_revenue";
  label: string;
  count: number;
  conversionRatePct: number;
  dropOffPct: number;
  healthStatus: "healthy" | "watch" | "leak";
  revenueUsd?: number;
}

export interface ConversionFunnelActionableFix {
  id: string;
  severity: "crimson" | "amber" | "emerald";
  label: string;
  detail: string;
  targetWorkspace: WorkspaceId;
  targetSubView: string;
  actionKey: string;
}

export interface ConversionFunnelDiagnosticsResponse {
  stages: ConversionFunnelStageMetric[];
  fixes: ConversionFunnelActionableFix[];
  dmVariantSummary: {
    totalTriggers: number;
    totalVariants: number;
    activeVariants: number;
    topVariantLabel: string | null;
    topVariantCtrPct: number;
  };
  leadMagnetSummary: LeadMagnetAnalyticsSummary;
  watchdogLeaksCount: number;
  generatedAt: string;
}
