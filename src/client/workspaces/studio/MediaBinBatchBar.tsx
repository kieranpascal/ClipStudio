import {
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { ClipBatchOperationResponse } from "../../../shared/types";
import { useClipBatchMutation } from "../../api/studioPhase9a";
import { useUiStore } from "../../stores/uiStore";

export function MediaBinBatchBar({
  totalCount,
  selectedIds,
  onToggleSelectAll,
  onClearSelection,
}: {
  totalCount: number;
  selectedIds: string[];
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
}) {
  const [tagInput, setTagInput] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [lastResult, setLastResult] = useState<ClipBatchOperationResponse | null>(null);

  const batchMut = useClipBatchMutation();
  const { pushToast } = useUiStore();

  const allSelected = totalCount > 0 && selectedIds.length === totalCount;

  async function runBatch(
    operation: "promote_qa" | "compliance_scan" | "hook_grade" | "assign_tags" | "delete",
    extra?: { tags?: string[]; confirmDelete?: boolean }
  ) {
    if (selectedIds.length === 0) return;
    const res = await batchMut.mutateAsync({
      clipIds: selectedIds,
      operation,
      qaStatus: "approved",
      ...extra,
    });
    setLastResult(res);
    pushToast({
      title: `Batch ${operation.replace("_", " ")}: ${res.succeededCount}/${res.processedCount} OK`,
      detail: res.results[0]?.summary,
      tone: res.failedCount > 0 ? "amber" : "emerald",
    });
    if (operation === "delete") {
      setConfirmDeleteOpen(false);
      onClearSelection();
    }
    if (operation === "assign_tags") {
      setTagInput("");
    }
  }

  return (
    <div className="space-y-2">
      <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-mono text-[11px] font-semibold">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
              className="accent-[#E1392B]"
              aria-label="Select all filtered clips"
            />
            <span>
              {selectedIds.length > 0
                ? `${selectedIds.length} SELECTED`
                : `SELECT ALL (${totalCount})`}
            </span>
          </label>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[11px] font-mono text-slate-500 hover:text-[#E1392B]"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={selectedIds.length === 0 || batchMut.isPending}
            onClick={() => void runBatch("promote_qa")}
            className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>Promote QA</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0 || batchMut.isPending}
            onClick={() => void runBatch("compliance_scan")}
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#10B981] disabled:opacity-40"
          >
            <ShieldCheck className="w-3 h-3 text-[#10B981]" />
            <span>Compliance Scan</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0 || batchMut.isPending}
            onClick={() => void runBatch("hook_grade")}
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B] disabled:opacity-40"
          >
            <Sparkles className="w-3 h-3 text-[#E1392B]" />
            <span>Grade Hooks</span>
          </button>

          <div className="flex items-center gap-1">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="tag1, tag2..."
              aria-label="Bulk tags to assign"
              className="h-7 w-28 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px]"
            />
            <button
              type="button"
              disabled={selectedIds.length === 0 || !tagInput.trim() || batchMut.isPending}
              onClick={() =>
                void runBatch("assign_tags", {
                  tags: tagInput
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Tag className="w-3 h-3" />
              <span>Tag</span>
            </button>
          </div>

          {!confirmDeleteOpen ? (
            <button
              type="button"
              disabled={selectedIds.length === 0 || batchMut.isPending}
              onClick={() => setConfirmDeleteOpen(true)}
              className="h-7 px-2.5 rounded-xs border border-[#E1392B]/40 text-[#E1392B] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={batchMut.isPending}
                onClick={() => void runBatch("delete", { confirmDelete: true })}
                className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold"
              >
                Confirm Delete ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px]"
              >
                Cancel
              </button>
            </div>
          )}

          {batchMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E1392B]" />}
        </div>
      </div>

      {lastResult && (
        <div className="p-2.5 rounded-xs border border-[#10B981]/30 bg-[#10B981]/5 text-[11px] font-mono space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-700 dark:text-[#10B981]">
              BATCH {lastResult.operation.toUpperCase()} · {lastResult.succeededCount}/
              {lastResult.processedCount} SUCCEEDED
            </span>
            <button
              type="button"
              onClick={() => setLastResult(null)}
              className="text-slate-500 hover:text-slate-200"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lastResult.results.slice(0, 6).map((r) => (
              <span
                key={r.clipId}
                className="px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              >
                {r.title.slice(0, 24)}: {r.summary}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
