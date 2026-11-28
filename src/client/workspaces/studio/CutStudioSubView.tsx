import { GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import type { ClipRecord } from "../../../shared/types";
import { useUpdateClipMutation } from "../../api/studio";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { ClipVariantDiffDrawer } from "./ClipVariantDiffDrawer";
import { CutInspectorCaptionsAudioPanel } from "./CutInspectorCaptionsAudioPanel";
import { CutInspectorHooksPanel } from "./CutInspectorHooksPanel";
import { CutRenderDock } from "./CutRenderDock";
import { ProgramPreviewMonitor } from "./ProgramPreviewMonitor";
import { StudioCraftPanel } from "./StudioCraftPanel";
import { UgcMatrixStudioCard } from "./UgcMatrixStudioCard";

export function CutStudioSubView({
  clips,
  activeClip,
  onSelectClip,
}: {
  clips: ClipRecord[];
  activeClip: ClipRecord | null;
  onSelectClip: (clipId: string) => void;
}) {
  const [inspectorTab, setInspectorTab] = useState<"hooks" | "captions" | "craft">("hooks");
  const [diffDrawerOpen, setDiffDrawerOpen] = useState(false);
  const { draft, isPlaying, setIsPlaying, setPlayheadSec, loadDraftFromClip } =
    useStudioStore();
  const { pushToast } = useUiStore();
  const updateClip = useUpdateClipMutation();

  useEffect(() => {
    if (activeClip) {
      loadDraftFromClip(activeClip);
    }
  }, [activeClip, loadDraftFromClip]);

  useEffect(() => {
    if (!isPlaying || !activeClip) return;
    const dur = Math.max(10, activeClip.durationSec || 30);
    const timer = window.setInterval(() => {
      const cur = useStudioStore.getState().playheadSec;
      const next = cur + 0.1;
      if (next >= dur) {
        setPlayheadSec(0);
        setIsPlaying(false);
      } else {
        setPlayheadSec(Number(next.toFixed(1)));
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeClip, setPlayheadSec, setIsPlaying]);

  if (!activeClip) {
    return (
      <div className="p-10 text-center text-xs text-slate-500">
        Create or select a clip from the Media Bin to launch the 9:16 Cut Studio.
      </div>
    );
  }

  async function handleSaveCut() {
    if (!activeClip || !draft) return;
    await updateClip.mutateAsync({
      clipId: activeClip.id,
      patch: {
        layout: draft.layout,
        captions: draft.captions,
        sfxCues: draft.sfxCues,
        brollCues: draft.brollCues,
      },
    });
    pushToast({ title: "Cut Studio edits saved to SQLite", detail: activeClip.title, tone: "emerald" });
  }

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[11px] text-slate-500">ACTIVE CLIP:</span>
          <select
            aria-label="Select active clip in Cut Studio"
            value={activeClip.id}
            onChange={(e) => onSelectClip(e.target.value)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs font-semibold max-w-sm"
          >
            {clips.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.durationSec}s · {c.sourcePlatform})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setDiffDrawerOpen(true)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-[#E1392B] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#E1392B]" />
            <span>Fork &amp; Diff Variants</span>
          </button>
        </div>

        <div className="inline-flex rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#E8ECF3] dark:bg-[#080A0F] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setInspectorTab("hooks")}
            className={`h-7 px-3 rounded-[2px] font-semibold ${
              inspectorTab === "hooks"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-white"
                : "text-slate-500"
            }`}
          >
            Hooks · Trial Reels · Compliance
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab("captions")}
            className={`h-7 px-3 rounded-[2px] font-semibold ${
              inspectorTab === "captions"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-white"
                : "text-slate-500"
            }`}
          >
            Templates · Localize · Audio DSP
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab("craft")}
            className={`h-7 px-3 rounded-[2px] font-semibold ${
              inspectorTab === "craft"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-white"
                : "text-slate-500"
            }`}
          >
            Craft · Filmstrip · UGC 3×2×2
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-5">
          <ProgramPreviewMonitor
            clip={activeClip}
            saving={updateClip.isPending}
            onSave={handleSaveCut}
          />
        </div>
        <div className="xl:col-span-7">
          {inspectorTab === "hooks" ? (
            <CutInspectorHooksPanel clip={activeClip} />
          ) : inspectorTab === "captions" ? (
            <CutInspectorCaptionsAudioPanel clip={activeClip} />
          ) : (
            <div className="space-y-4">
              <StudioCraftPanel clip={activeClip} />
              <UgcMatrixStudioCard clip={activeClip} />
            </div>
          )}
        </div>
      </div>

      <CutRenderDock clip={activeClip} />

      <ClipVariantDiffDrawer
        open={diffDrawerOpen}
        activeClip={activeClip}
        onClose={() => setDiffDrawerOpen(false)}
        onSelectClip={onSelectClip}
      />
    </div>
  );
}
