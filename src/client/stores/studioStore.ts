import { create } from "zustand";

interface StudioState {
  selectedClipId: string | null;
  showSafeZones: boolean;
  setSelectedClipId: (id: string | null) => void;
  setShowSafeZones: (show: boolean) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  selectedClipId: null,
  showSafeZones: true,
  setSelectedClipId: (selectedClipId) => set({ selectedClipId }),
  setShowSafeZones: (showSafeZones) => set({ showSafeZones }),
}));
