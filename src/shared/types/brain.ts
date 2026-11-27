import type { MissionAutonomyMode, MissionIdea, MissionStageRecord } from "./missions";

export type PlaybookDomain =
  | "hook"
  | "template"
  | "voiceover"
  | "caption"
  | "cta_placement"
  | "landing_page"
  | "email_subject"
  | "affiliate_offer"
  | "posting_slot"
  | "carousel";

export type PlaybookRuleStatus =
  | "hypothesis"
  | "testing"
  | "proven_winner"
  | "retired_fatigued";

export type SelfMemOperation =
  | "add"
  | "replace"
  | "merge"
  | "demote"
  | "promote"
  | "delete";

export interface PlaybookRuleRecord {
  id: string;
  domain: PlaybookDomain;
  niche: string | null;
  platform: string | null;
  ruleText: string;
  isAntiPattern: boolean;
  confidenceScore: number;
  sampleSize: number;
  liftPct: number;
  status: PlaybookRuleStatus;
  rationale: string | null;
  supersedesId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingFeedbackRecord {
  id: string;
  entryType: "thumbs_up" | "thumbs_down" | "swipe_file" | "buying_intent_comment";
  domain: string | null;
  niche: string | null;
  sourceRefId: string | null;
  contentText: string;
  userNote: string | null;
  draftReply: string | null;
  processedIntoRuleId: string | null;
  createdAt: string;
}

export interface SwipeFileEntry extends TrainingFeedbackRecord {
  platform: string | null;
  sourceUrl: string | null;
}

export interface CompiledPromptBlock {
  domain: PlaybookDomain;
  niche: string | null;
  platform: string | null;
  provenWinners: PlaybookRuleRecord[];
  antiPatterns: PlaybookRuleRecord[];
  swipeReferences: SwipeFileEntry[];
  brandVoiceDirective: string;
  compiledText: string;
  tokenEstimate: number;
}

export interface ReflectionPassNote {
  pass: number;
  score: number;
  strengths: string[];
  violations: string[];
  revisionFocus: string;
  adopted: boolean;
}

export interface ReflectionTrace {
  domain: PlaybookDomain;
  niche: string | null;
  platform: string | null;
  initialDraft: string;
  critiqueNotes: ReflectionPassNote[];
  revisedDraft: string;
  finalOutput: string;
  finalScore: number;
  bestPassUsed: number;
  passesUsed: number;
  rulesApplied: Array<{
    id: string;
    ruleText: string;
    status: PlaybookRuleStatus;
    isAntiPattern: boolean;
  }>;
  provider: "lm-studio" | "gemini" | "local-fallback";
  model: string;
}

export interface BrainPolicyConfig {
  learningCadence: "manual" | "6h" | "12h" | "24h";
  autoAdoptSafeRules: boolean;
  minConfidenceForAutoAdopt: number;
  minSampleSizeForAutoAdopt: number;
  brandVoicePersona: string;
  brandVoiceTone: string;
  customVoiceDirective: string;
  lastLearningCycleAt: string | null;
}

export interface LearningCycleReport {
  cycleAt: string;
  analyzedFeedbackCount: number;
  analyzedClipsCount: number;
  proposedRules: PlaybookRuleRecord[];
  autoPromotedRuleIds: string[];
  summary: string;
}

export interface MissionRecord {
  id: string;
  prompt: string;
  nicheFocus: string | null;
  autonomyMode: MissionAutonomyMode;
  scheduleCadence: string | null;
  status: "active" | "awaiting_approval" | "completed" | "paused" | "failed";
  currentStageIndex: number;
  ideas: MissionIdea[] | null;
  selectedIdeaId: string | null;
  activeClipId: string | null;
  stages: MissionStageRecord[] | null;
  learnedUpdates: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalGateRecord {
  id: string;
  missionId: string | null;
  copilotThreadId: string | null;
  toolName: string;
  toolArgs: Record<string, unknown> | null;
  previewSummary: string;
  estCostUsd: number;
  status: "pending" | "approved" | "edited_approved" | "rejected";
  resolvedAt: string | null;
  createdAt: string;
}
