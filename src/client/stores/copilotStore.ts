import { create } from "zustand";

export type CopilotMode = "guide" | "auto";

interface CopilotState {
  open: boolean;
  mode: CopilotMode;
  draftPrompt: string;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  setMode: (mode: CopilotMode) => void;
  setDraftPrompt: (prompt: string) => void;
}

export const useCopilotStore = create<CopilotState>((set) => ({
  open: false,
  mode: "guide",
  draftPrompt: "",
  setOpen: (open) => set({ open }),
  toggleOpen: () => set((state) => ({ open: !state.open })),
  setMode: (mode) => set({ mode }),
  setDraftPrompt: (draftPrompt) => set({ draftPrompt }),
}));
