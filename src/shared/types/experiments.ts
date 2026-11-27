export type ExperimentStage =
  | "hook"
  | "trial_reel"
  | "cta_placement"
  | "landing_page"
  | "cloaked_link"
  | "email_subject";

export type ExperimentStrategy = "classic_ab" | "thompson_bandit";

export type ExperimentStatus = "running" | "winner_locked" | "paused";

export type AttributionEventType =
  | "video_stat_sync"
  | "link_click"
  | "lp_view"
  | "email_optin"
  | "email_click"
  | "conversion_initial"
  | "conversion_renewal"
  | "conversion_clawback"
  | "coupon_redeem"
  | "bounty_payout"
  | "commerce_tag_click";

export interface ExperimentRecord {
  id: string;
  name: string;
  stage: ExperimentStage;
  strategy: ExperimentStrategy;
  niche: string | null;
  status: ExperimentStatus;
  winnerArmId: string | null;
  confidencePct: number | null;
  promotedRuleId: string | null;
  createdAt: string;
}

export interface ExperimentArmRecord {
  id: string;
  experimentId: string;
  label: string;
  payload: Record<string, unknown> | null;
  alpha: number;
  beta: number;
  trafficWeightPct: number;
  impressions: number;
  conversions: number;
  revenueUsd: number;
  retentionPct: number;
}

export interface AttributionEventRecord {
  id: string;
  eventType: AttributionEventType;
  clipId: string | null;
  offerId: string | null;
  linkId: string | null;
  lpId: string | null;
  experimentId: string | null;
  armId: string | null;
  subscriberId: string | null;
  platform: string | null;
  subIdRaw: string | null;
  amountUsd: number;
  isRecurring: boolean;
  isSimulated: boolean;
  metadata: Record<string, unknown> | null;
  occurredAt: string;
}
