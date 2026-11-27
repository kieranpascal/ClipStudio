import { Layers, ArrowLeft } from "lucide-react";
import { useState } from "react";
import type { WorkspaceId } from "../../shared/types";
import {
  StudioPageHeader,
  StudioSectionHeader,
  StudioSubNavBar,
} from "../components/chrome/StudioChrome";
import { getWorkspaceMeta } from "../config/workspaces";
import { useUiStore } from "../stores/uiStore";

export function WorkspacePlaceholder({ workspaceId }: { workspaceId: WorkspaceId }) {
  const meta = getWorkspaceMeta(workspaceId);
  const { setActiveWorkspace } = useUiStore();
  const [selectedSubView, setSelectedSubView] = useState(meta.subViews[0] || "Overview");

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section={`0${meta.order} · ${meta.label}`}
        title={meta.label}
        subtitle={meta.description}
        metaItems={[
          { label: `TARGET: PHASE ${meta.targetPhase}`, emphasis: "crimson" },
          { label: `${meta.v1Features.length} V1 PARITY FEATURES`, emphasis: "emerald" },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setActiveWorkspace("dashboard")}
            className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Command</span>
          </button>
        }
      />

      <StudioSubNavBar
        value={selectedSubView}
        onChange={setSelectedSubView}
        tabs={meta.subViews.map((name) => ({ id: name, label: name }))}
      />

      <div className="p-5 flex-1">
        <div className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-5 space-y-4">
          <StudioSectionHeader
            zone="action"
            title={`${selectedSubView} — Phase ${meta.targetPhase} Build Slot`}
            detail={`Workspace ${meta.id}`}
          />
          <div className="flex items-start gap-3 p-4 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <Layers className="w-5 h-5 text-[#E1392B] shrink-0 mt-0.5" />
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p>
                This workspace shell is wired into the Phase 1 navigation spine, Zustand state, and TanStack Query provider. Its full backend routes and interactive UI views are scheduled for <strong>Phase {meta.targetPhase}</strong>.
              </p>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Sub-views: {meta.subViews.join(" · ")}
              </div>
              <div className="font-mono text-[11px] text-[#10B981]">
                Absorbed V1 Feature IDs: {meta.v1Features.join(", ")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
