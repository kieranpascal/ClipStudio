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

export type ResearchSignalStatus = "active" | "promoted" | "dismissed";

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
  createdAt: string;
}
