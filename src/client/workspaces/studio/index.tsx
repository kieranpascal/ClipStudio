import { ArrowLeft, Film } from "lucide-react";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { WorkspacePlaceholder } from "../WorkspacePlaceholder";

export function StudioWorkspace() {
  const { selectedClipId } = useStudioStore();
  const { selectedEntity, setActiveWorkspace } = useUiStore();

  return (
    <div className="min-h-full flex flex-col">
      {selectedClipId && (
        <div className="px-5 py-2.5 border-b border-[#10B981]/40 bg-[#10B981]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#10B981]" />
            <span className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
              Active Clip Selected:
            </span>
            <span className="font-mono text-[#10B981] font-semibold">
              {selectedClipId}
            </span>
            {selectedEntity?.label && (
              <span className="text-slate-600 dark:text-slate-300 truncate max-w-md">
                — {selectedEntity.label}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveWorkspace("research")}
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Back to Research &amp; Intel</span>
          </button>
        </div>
      )}
      <div className="flex-1">
        <WorkspacePlaceholder workspaceId="studio" />
      </div>
    </div>
  );
}
