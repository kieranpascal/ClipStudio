import type { ApprovalGateRecord, MissionRecord, ReflectionTrace } from "./brain";

export type MissionStageId =
  | "research"
  | "select"
  | "edit"
  | "audio"
  | "captions"
  | "effects"
  | "translate"
  | "review"
  | "optimize"
  | "publish"
  | "monitor"
  | "learn";

export type MissionAutonomyMode = "walkthrough" | "approval-gates" | "full-auto";

export type MissionStageGateMode = "ASK" | "AUTO";

export type MissionStageStatus =
  | "pending"
  | "awaiting_approval"
  | "completed"
  | "failed"
  | "skipped";

export interface MissionIdea {
  id: string;
  rank: number;
  title: string;
  niche: string;
  platform: string;
  hookAngle: string;
  predictedOutlierScore: number;
  estRpmUsd: number;
  affiliateAngle: string;
  format: "short_video" | "carousel_4x5";
}

export interface MissionMutatedEntity {
  type: string;
  id: string;
  detail: string;
}

export interface MissionStageRecord {
  id: MissionStageId;
  index: number;
  label: string;
  description: string;
  gateMode: MissionStageGateMode;
  status: MissionStageStatus;
  approvalGateId: string | null;
  summary: string | null;
  mutatedEntities: MissionMutatedEntity[];
  reflectionTrace?: ReflectionTrace | null;
  completedAt: string | null;
}

export interface MissionPreset {
  id: string;
  label: string;
  nicheFocus: string;
  platform: string;
  prompt: string;
  autonomyMode: MissionAutonomyMode;
}

export interface MissionAdvanceResponse {
  mission: MissionRecord;
  executedStages: MissionStageId[];
  pausedAtGate: ApprovalGateRecord | null;
}

export interface SeedDemoResponse {
  seeded: boolean;
  skippedReason?: string;
  inserted: {
    clips: number;
    affiliateOffers: number;
    landingPages: number;
    experiments: number;
    playbookRules: number;
    swipeEntries: number;
  };
}
