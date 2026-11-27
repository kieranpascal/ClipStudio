import type { ClipRecord } from "./clips";

export type ResearchSignalType =
  | "trend_pulse"
  | "library_gap"
  | "competitor_gap"
  | "outlier_brief"
  | "competitor_alert"
  | "deep_finding"
  | "format_dna"
  | "industry_news"
  | "sentiment_snapshot";

export type CommanderStage =
  | "inbox"
  | "shortlisted"
  | "in_production"
  | "archived";

export type ResearchSignalStatus =
  | CommanderStage
  | "active"
  | "promoted"
  | "dismissed";

export interface SignalSparklinePoint {
  recordedAt: string;
  velocityScore: number;
  heatLevel?: "breakout" | "rising" | "steady";
}

export interface ResearchSignalRecord {
  id: string;
  signalType: ResearchSignalType;
  niche: string | null;
  title: string;
  sourceName: string | null;
  sourceUrl: string | null;
  score: number;
  estRpmUsd: number;
  payload: Record<string, unknown> | null;
  pinned: boolean;
  status: ResearchSignalStatus;
  stage: CommanderStage;
  platform: string | null;
  velocityScore: number;
  gapScore: number;
  hookMechanic: string;
  monetizationFit: string;
  notes: string;
  assignedOfferId: string | null;
  sparkline: SignalSparklinePoint[];
  createdAt: string;
}

export interface SignalsListResult {
  signals: ResearchSignalRecord[];
  total: number;
  countsByStage: Record<CommanderStage, number>;
}

export interface DeepScanResult {
  scanId: string;
  provider: string;
  model: string;
  executiveBrief: string;
  signals: ResearchSignalRecord[];
  rulesApplied: string[];
}

export interface GapItemRecord {
  id: string;
  gapType: "library_gap" | "competitor_gap";
  topic: string;
  niche: string;
  platform: string;
  noveltyPct: number;
  velocityScore: number;
  gapScore: number;
  estRpmUsd: number;
  competitorChannel: string | null;
  competitorBlindspot: string | null;
  sponsorIntel: string | null;
  hookMechanic: string;
  counterHookBanner: string;
  recommendedTemplate: string;
  weaknessToExploit: string;
  monetizationFit: string;
  signalId: string;
}

export interface CounterBriefRecord {
  id: string;
  rivalChannel: string;
  title: string;
  hookMechanic: string;
  counterHookBanner: string;
  weaknessToExploit: string;
  recommendedTemplate: string;
  sponsorDetected: string | null;
  estRpmUsd: number;
  signalId: string;
}

export interface GapScanResult {
  libraryGaps: GapItemRecord[];
  competitorGaps: GapItemRecord[];
  counterBriefs: CounterBriefRecord[];
  clipsAudited: number;
  rulesChecked: number;
  provider: string;
  signals: ResearchSignalRecord[];
}

export interface CompetitorBreakdown {
  hookMechanic: string;
  pacingNotes: string;
  retentionTriggers: string[];
  weaknessToExploit: string;
  counterHookBanner: string;
  recommendedTemplate: string;
  suggestedVoicePrompt: string;
  generatedAt: string;
}

export interface CounterClipResult {
  clip: ClipRecord;
  id: string;
  clipId: string;
  hookMechanic: string;
  counterHookBanner: string;
  recommendedTemplate: string;
  weaknessToExploit: string;
  pacingNotes: string;
  retentionTriggers: string[];
  breakdown: CompetitorBreakdown;
}

export interface FormatDnaBeat {
  beatNumber: number;
  timeWindow: string;
  purpose: string;
  visualDirection: string;
  narrationCue: string;
}

export interface FormatDnaSpec {
  title: string;
  sourceUrl: string | null;
  platform: string;
  niche: string;
  audiencePromise: string;
  hookPattern: string;
  hookArchetype: string;
  beatCadence: FormatDnaBeat[];
  visualPacing: string;
  captionRhythm: string;
  ctaTiming: string;
  durationTargetSec: number;
  durationTargetLabel: string;
  monetizationAngle: string;
  recommendedTemplate: string;
  reusableRuleText: string;
}

export interface FormatDnaResult {
  signal: ResearchSignalRecord;
  dna: FormatDnaSpec;
  provider: string;
}

export interface SaveFormatDnaResult {
  rule: {
    id: string;
    domain: string;
    ruleText: string;
    status: string;
  } | null;
  swipeEntry: {
    id: string;
    contentText: string;
  } | null;
  signalId: string | null;
}

export interface CommentSentimentBreakdown {
  positivePct: number;
  polarizingPct: number;
  negativePct: number;
  executiveSummary: string;
  directorDirective: string;
}

export interface EditingStyleVerdict {
  styleName: string;
  templateHint: string;
  sentimentScore: number;
  verdict: "loved" | "polarizing" | "fatigued";
  audienceTakeaway: string;
  directorAdjustment: string;
}

export interface BuyingIntentCommentRecord {
  id: string;
  authorHandle: string;
  platform: string;
  commentText: string;
  intentScore: number;
  matchedTrigger: string;
  niche: string | null;
  draftReply: string | null;
  matchedSlug: string | null;
  matchedOfferName: string | null;
  approvalStatus: "draft" | "approved" | "copied";
  createdAt: string;
}

export interface CommentAnalysisResult {
  signalId: string;
  niche: string;
  platform: string;
  breakdown: CommentSentimentBreakdown;
  styleScores: EditingStyleVerdict[];
  painPoints: string[];
  videoIdeaRequests: string[];
  buyingIntentComments: BuyingIntentCommentRecord[];
  provider: string;
}

export interface TrendItemRecord extends ResearchSignalRecord {
  heatLevel: "breakout" | "rising" | "steady";
  category: string;
  summary: string;
  clipAngle: string;
  recommendedTemplate: string;
  history: SignalSparklinePoint[];
  tracked: boolean;
}

export interface NewsBriefRecord {
  id: string;
  title: string;
  category: "platform-policy" | "ai-tools" | "monetization" | "creator-meta";
  sourceName: string;
  sourceUrl: string | null;
  summary: string;
  actionableAngle: string;
  niche: string | null;
  fedToPlaybook: boolean;
  createdAt: string;
}

export type CrawlerFeedType = "rss" | "channel" | "keyword";

export interface CrawlerFeedRecord {
  id: string;
  name: string;
  feedType: CrawlerFeedType;
  targetUrlOrQuery: string;
  niche: string;
  platform: string;
  cadenceHours: number;
  active: boolean;
  lastRunAt: string | null;
  lastJobId: string | null;
  lastStatus: "idle" | "queued" | "running" | "completed" | "failed";
  lastInsertedCount: number;
  createdAt: string;
  updatedAt: string;
}
