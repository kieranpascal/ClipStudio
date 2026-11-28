import { create } from "zustand";
import type {
  BrollCue,
  CaptionSegment,
  ClipRecord,
  SfxCue,
  StudioLayout,
} from "../../shared/types";

export type StudioSubViewId =
  | "media-bin"
  | "cut-studio"
  | "carousel"
  | "vod"
  | "long-form"
  | "templates";

export interface StudioEditSnapshot {
  layout: Partial<StudioLayout>;
  captions: CaptionSegment[];
  sfxCues: SfxCue[];
  brollCues: BrollCue[];
}

const MAX_UNDO_STEPS = 25;

function cloneSnapshot(snap: StudioEditSnapshot): StudioEditSnapshot {
  return {
    layout: { ...snap.layout },
    captions: snap.captions.map((c) => ({ ...c })),
    sfxCues: snap.sfxCues.map((s) => ({ ...s })),
    brollCues: snap.brollCues.map((b) => ({ ...b })),
  };
}

export function snapshotFromClip(clip: ClipRecord): StudioEditSnapshot {
  return {
    layout: {
      template: "split-stack",
      aspectRatio: "9:16",
      facecamHeightPercent: 36,
      sourceFacecamRect: { x: 0.72, y: 0.05, w: 0.24, h: 0.32 },
      sourceGameplayRect: { x: 0.12, y: 0.05, w: 0.76, h: 0.9 },
      captionStyle: "kinetic-highlight",
      captionFont: "jakarta",
      captionHighlightColor: "#E1392B",
      showHookBanner: true,
      hookBannerText: clip.title.slice(0, 36).toUpperCase(),
      hookBannerPosition: "top",
      hookStartSec: 0,
      hookDurationSec: 3.5,
      prependPeakHook: false,
      watermarkHandle: "@clipstudio",
      watermarkOpacity: 0.65,
      targetLufs: -14,
      truePeakDb: -1.0,
      autoShiftCollisionMargin: true,
      ...((clip.layout || {}) as Partial<StudioLayout>),
    },
    captions: Array.isArray(clip.captions) ? (clip.captions as CaptionSegment[]) : [],
    sfxCues: Array.isArray(clip.sfxCues) ? (clip.sfxCues as SfxCue[]) : [],
    brollCues: Array.isArray(clip.brollCues) ? (clip.brollCues as BrollCue[]) : [],
  };
}

interface StudioState {
  selectedClipId: string | null;
  activeSubView: StudioSubViewId;
  showSafeZones: boolean;
  playheadSec: number;
  isPlaying: boolean;
  draftClipId: string | null;
  draft: StudioEditSnapshot | null;
  past: StudioEditSnapshot[];
  future: StudioEditSnapshot[];
  setSelectedClipId: (id: string | null) => void;
  setActiveSubView: (subView: StudioSubViewId) => void;
  setShowSafeZones: (show: boolean) => void;
  setPlayheadSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;
  loadDraftFromClip: (clip: ClipRecord, force?: boolean) => void;
  applyDraftChange: (updater: (prev: StudioEditSnapshot) => StudioEditSnapshot) => void;
  undo: () => void;
  redo: () => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  selectedClipId: null,
  activeSubView: "media-bin",
  showSafeZones: true,
  playheadSec: 0,
  isPlaying: false,
  draftClipId: null,
  draft: null,
  past: [],
  future: [],
  setSelectedClipId: (selectedClipId) => set({ selectedClipId }),
  setActiveSubView: (activeSubView) => set({ activeSubView }),
  setShowSafeZones: (showSafeZones) => set({ showSafeZones }),
  setPlayheadSec: (playheadSec) => set({ playheadSec: Math.max(0, playheadSec) }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  loadDraftFromClip: (clip, force = false) =>
    set((state) => {
      if (!force && state.draftClipId === clip.id && state.draft) {
        return state;
      }
      return {
        draftClipId: clip.id,
        draft: snapshotFromClip(clip),
        past: [],
        future: [],
        playheadSec: 0,
        isPlaying: false,
      };
    }),
  applyDraftChange: (updater) =>
    set((state) => {
      if (!state.draft) return state;
      const next = cloneSnapshot(updater(cloneSnapshot(state.draft)));
      const nextPast = [...state.past, cloneSnapshot(state.draft)].slice(-MAX_UNDO_STEPS);
      return {
        draft: next,
        past: nextPast,
        future: [],
      };
    }),
  undo: () =>
    set((state) => {
      if (state.past.length === 0 || !state.draft) return state;
      const previous = state.past[state.past.length - 1];
      return {
        draft: cloneSnapshot(previous),
        past: state.past.slice(0, -1),
        future: [cloneSnapshot(state.draft), ...state.future].slice(0, MAX_UNDO_STEPS),
      };
    }),
  redo: () =>
    set((state) => {
      if (state.future.length === 0 || !state.draft) return state;
      const next = state.future[0];
      return {
        draft: cloneSnapshot(next),
        past: [...state.past, cloneSnapshot(state.draft)].slice(-MAX_UNDO_STEPS),
        future: state.future.slice(1),
      };
    }),
}));
