import type { ContentNiche } from "./common";

export type DiscoveredAssetType = "stock-footage" | "meme-template";

export interface DiscoveredAsset {
  id: string;
  title: string;
  assetType: DiscoveredAssetType;
  sourceName: string;
  sourceUrl: string;
  license: string;
  niche: ContentNiche | string;
  tags: string[];
  recommendedBeatSec: number;
  previewNote: string;
}

export interface AiLabPricingTable {
  chatUsd: number;
  voiceProducerUsd: number;
  imageFastUsd: number;
  imageProUsd: number;
  videoUsd: number;
  transcribeLocalUsd: number;
  transcribeCloudUsd: number;
  musicUsd: number;
}

export interface AiLabBudgetSummary {
  monthlySpendUsd: number;
  monthlySpendCapUsd: number;
  remainingBudgetUsd: number;
  hasGeminiKey: boolean;
  lmStudioReachable: boolean;
  lmStudioEndpoint: string;
  ffmpegAvailable: boolean;
  pricing: AiLabPricingTable;
}

export interface AiLabChatSource {
  title: string;
  url: string;
}

export interface AiLabChatResponse {
  reply: string;
  provider: "lm-studio" | "gemini" | "local-fallback";
  model: string;
  estCostUsd: number;
  usedSearch: boolean;
  rulesApplied: string[];
  sources: AiLabChatSource[];
}

export interface AiLabVoiceCueResponse {
  reply: string;
  hookCue: string;
  voiceProfile: string;
  provider: "lm-studio" | "gemini" | "local-fallback";
  geminiLiveReady: boolean;
  estCostUsd: number;
}

export interface AiLabMediaOutput {
  status: "executed" | "awaiting_approval";
  provider: string;
  estCostUsd: number;
  assetId?: string;
  fileUrl?: string;
  dataUri?: string;
  mimeType?: string;
  note: string;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    estCostUsd: number;
    status: string;
  };
}

export interface AiLabTranscribeOutput {
  mode: "ffmpeg_whisper" | "gemini" | "fallback";
  text: string;
  wordCount: number;
  segments: Array<{ id: string; startSec: number; endSec: number; text: string }>;
  appliedToClipId: string | null;
  estCostUsd: number;
  note: string;
}
