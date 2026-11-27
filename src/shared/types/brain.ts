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

export interface MissionRecord {
  id: string;
  prompt: string;
  nicheFocus: string | null;
  autonomyMode: "walkthrough" | "approval-gates" | "full-auto";
  scheduleCadence: string | null;
  status: string;
  currentStageIndex: number;
  ideas: unknown[] | null;
  selectedIdeaId: string | null;
  activeClipId: string | null;
  stages: unknown[] | null;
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
