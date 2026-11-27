import type {
  AffiliateOfferRecord,
  BackupManifestRecord,
  ContentFormat,
  DataMode,
  ExperimentArmRecord,
  ExperimentRecord,
  LongFormBlueprintRecord,
  PlaybookRuleRecord,
  PublishStatus,
  QaStatus,
  SponsorMediaKitRecord,
  TrainingFeedbackRecord,
  ApprovalGateRecord,
} from "./index";

export interface DashboardKpiMetric {
  id: string;
  label: string;
  value: string;
  subtext: string;
  tone: "default" | "emerald" | "crimson" | "amber";
  isForecast: boolean;
}

export interface DashboardActionAlert {
  id: string;
  kind: "roi_surge" | "rival_trigger" | "sponsor_burn";
  title: string;
  detail: string;
  severity: "emerald" | "amber" | "crimson";
  entityId: string | null;
  entityType: string | null;
  createdAt: string;
}

export interface DashboardPipelineClipItem {
  id: string;
  title: string;
  contentFormat: ContentFormat;
  sourcePlatform: string;
  niche: string | null;
  durationSec: number;
  qaStatus: QaStatus;
  publishStatus: PublishStatus;
  scheduledFor: string | null;
  views: number;
  outlierMultiplier: number | null;
  clipHealthScore: number | null;
  hookScore: number | null;
  updatedAt: string;
}

export interface DashboardAttributionNode {
  id: string;
  label: string;
  stage: "content" | "link" | "page" | "conversion";
  value: number;
  isSimulated: boolean;
}

export interface DashboardAttributionLink {
  source: string;
  target: string;
  value: number;
  isSimulated: boolean;
}

export interface DashboardExperimentWithArms extends ExperimentRecord {
  arms: ExperimentArmRecord[];
}

export interface DashboardMissionSummary {
  id: string;
  prompt: string;
  nicheFocus: string | null;
  autonomyMode: string;
  status: string;
  currentStageIndex: number;
  totalStages: number;
  updatedAt: string;
}

export interface DashboardSummaryResponse {
  mode: DataMode;
  generatedAt: string;
  isSimulatedForecast: boolean;
  forecastDisclaimer: string | null;
  command: {
    kpis: DashboardKpiMetric[];
    actionInbox: {
      pendingApprovals: ApprovalGateRecord[];
      roiSurges: DashboardActionAlert[];
      rivalTriggers: DashboardActionAlert[];
      sponsorBurnAlerts: DashboardActionAlert[];
    };
    todaysPulse: {
      clipsUpdatedToday: number;
      publishedCount: number;
      readyCount: number;
      scheduledCount: number;
      draftsCount: number;
      linkClicks: number;
      lpViews: number;
      optins: number;
      emailDeliveries: number;
      activeSignals: number;
    };
  };
  pipeline: {
    clips: DashboardPipelineClipItem[];
    longForm: LongFormBlueprintRecord[];
    stageCounts: {
      draft: number;
      ready: number;
      scheduled: number;
      published: number;
      longFormTotal: number;
    };
  };
  money: {
    evergreen: {
      offersCount: number;
      offers: AffiliateOfferRecord[];
      realRevenueUsd: number;
      recurringConversions: number;
      avgEst12mLtvUsd: number;
      avgEstLifetimeLtvUsd: number;
      forecastMonthlyMrrUsd: number | null;
    };
    quickTrendAndBounties: {
      offersCount: number;
      bountiesCount: number;
      offers: AffiliateOfferRecord[];
      realRevenueUsd: number;
      cpaAndBountyConversions: number;
      totalBountyPoolUsd: number;
      forecastShortTermUsd: number | null;
    };
    funnelMetrics: {
      cloakedLinksCount: number;
      activeLandingPagesCount: number;
      totalLinkClicks: number;
      totalLpViews: number;
      totalOptins: number;
      totalSubscribers: number;
      optinRatePct: number;
      emailSequencesCount: number;
      emailDeliveriesCount: number;
      emailOpensCount: number;
      emailClicksCount: number;
    };
    sponsors: SponsorMediaKitRecord[];
    attributionFlow: {
      nodes: DashboardAttributionNode[];
      links: DashboardAttributionLink[];
    };
  };
  splitTest: {
    experiments: DashboardExperimentWithArms[];
    stageBreakdown: Record<string, number>;
    totalRunning: number;
    totalWinnerLocked: number;
    promotedCount: number;
  };
  aiBrain: {
    playbookSummary: {
      total: number;
      provenWinners: number;
      testing: number;
      hypotheses: number;
      retired: number;
      antiPatterns: number;
      recentChanges: PlaybookRuleRecord[];
    };
    missions: DashboardMissionSummary[];
    feedbackStream: {
      items: TrainingFeedbackRecord[];
      counts: Record<string, number>;
    };
    systemHealth: {
      sqliteWalMode: boolean;
      lmStudioConfigured: boolean;
      lmStudioEndpoint: string;
      lmStudioReachable: boolean;
      geminiKeyConfigured: boolean;
      activeComputeTier: string;
      monthlySpendUsd: number;
      monthlySpendCapUsd: number;
      latestBackup: BackupManifestRecord | null;
      backupsCount: number;
      pendingApprovalsCount: number;
    };
  };
}
