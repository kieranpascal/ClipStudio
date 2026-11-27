import { create } from "zustand";
import type {
  ApprovalGateRecord,
  ComputeTier,
  CopilotMode,
  CopilotToolExecution,
  GuideStepPreview,
} from "../../shared/types";

export interface CopilotChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: CopilotMode;
  provider?: "lm-studio" | "gemini" | "local-fallback";
  model?: string;
  computeTier?: ComputeTier;
  estCostUsd?: number;
  guideSteps?: GuideStepPreview[];
  toolExecutions?: CopilotToolExecution[];
  feedbackGiven?: "thumbs_up" | "thumbs_down" | null;
  createdAt: string;
}

const WIDTH_STORAGE_KEY = "clipstudio_copilot_width";

function readInitialWidth(): number {
  if (typeof window === "undefined") return 380;
  const raw = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY));
  if (Number.isFinite(raw) && raw >= 320 && raw <= 640) return raw;
  return 380;
}

interface CopilotState {
  open: boolean;
  mode: CopilotMode;
  width: number;
  threadId: string | null;
  draftPrompt: string;
  messages: CopilotChatMessage[];
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  setMode: (mode: CopilotMode) => void;
  setWidth: (width: number) => void;
  setThreadId: (threadId: string | null) => void;
  setDraftPrompt: (prompt: string) => void;
  appendMessage: (msg: CopilotChatMessage) => void;
  markMessageFeedback: (
    messageId: string,
    rating: "thumbs_up" | "thumbs_down"
  ) => void;
  updateApprovalGateInMessages: (gate: ApprovalGateRecord) => void;
  clearThread: () => void;
}

export const useCopilotStore = create<CopilotState>((set) => ({
  open: false,
  mode: "guide",
  width: readInitialWidth(),
  threadId: null,
  draftPrompt: "",
  messages: [],
  setOpen: (open) => set({ open }),
  toggleOpen: () => set((state) => ({ open: !state.open })),
  setMode: (mode) => set({ mode }),
  setWidth: (width) => {
    const clamped = Math.max(320, Math.min(640, Math.round(width)));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(clamped));
    }
    set({ width: clamped });
  },
  setThreadId: (threadId) => set({ threadId }),
  setDraftPrompt: (draftPrompt) => set({ draftPrompt }),
  appendMessage: (msg) =>
    set((state) => ({ messages: [...state.messages, msg] })),
  markMessageFeedback: (messageId, rating) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId ? { ...m, feedbackGiven: rating } : m
      ),
    })),
  updateApprovalGateInMessages: (gate) =>
    set((state) => ({
      messages: state.messages.map((m) => {
        if (!m.toolExecutions) return m;
        return {
          ...m,
          toolExecutions: m.toolExecutions.map((ex) => {
            if (ex.approvalGate?.id !== gate.id) return ex;
            return {
              ...ex,
              status:
                gate.status === "rejected" ? "failed" : "executed",
              approvalGate: gate,
            };
          }),
        };
      }),
    })),
  clearThread: () => set({ threadId: null, messages: [] }),
}));
