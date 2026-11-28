import { GitBranch, History, Loader2, RotateCcw, X } from "lucide-react";
import {
  usePlaybookLineageQuery,
  useRollbackPlaybookMutation,
} from "../../api/phase9aBrain";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useUiStore } from "../../stores/uiStore";

export function PlaybookLineageDrawer({
  ruleId,
  onClose,
}: {
  ruleId: string | null;
  onClose: () => void;
}) {
  const lineageQuery = usePlaybookLineageQuery(ruleId, Boolean(ruleId));
  const rollbackMut = useRollbackPlaybookMutation();
  const { pushToast } = useUiStore();

  useDialogA11y(Boolean(ruleId), onClose);

  if (!ruleId) return null;

  const data = lineageQuery.data;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="SelfMem Playbook Rule Lineage"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white dark:bg-[#151922] border-l border-[#CDD5E0] dark:border-[#252C3B] flex flex-col shadow-2xl"
      >
        <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#E1392B]" />
            <h2 className="font-display text-sm font-bold">
              SelfMem Supersession Lineage &amp; Rollback
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playbook lineage drawer"
            className="p-1 text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {lineageQuery.isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 font-mono text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
              <span>Tracing supersedes_id ancestry...</span>
            </div>
          ) : data ? (
            <>
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase text-slate-500 font-semibold">
                  Version Timeline ({data.timeline.length} version{data.timeline.length === 1 ? "" : "s"})
                </div>
                {data.timeline.map((node, idx) => {
                  const isCurrent = node.id === data.rule.id;
                  return (
                    <div
                      key={node.id}
                      className={`p-3 rounded-xs border space-y-1.5 ${
                        isCurrent
                          ? "border-[#E1392B] bg-[#E1392B]/5"
                          : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-bold">
                          v{idx + 1} · {node.id} {isCurrent ? "(INSPECTED)" : ""}
                        </span>
                        <span
                          className={
                            node.status === "proven_winner"
                              ? "text-emerald-700 dark:text-[#10B981]"
                              : node.status === "retired_fatigued"
                                ? "text-[#E1392B]"
                                : "text-sky-500"
                          }
                        >
                          {node.status}
                        </span>
                      </div>
                      <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                        {node.ruleText}
                      </div>
                      {node.rationale && (
                        <div className="text-[11px] text-slate-500">{node.rationale}</div>
                      )}
                      <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-slate-500">
                        <span>
                          conf {Math.round(node.confidenceScore * 100)}% · n={node.sampleSize} · lift{" "}
                          {node.liftPct >= 0 ? "+" : ""}
                          {node.liftPct}%
                        </span>
                        {!isCurrent && (
                          <button
                            type="button"
                            disabled={rollbackMut.isPending}
                            onClick={async () => {
                              const res = await rollbackMut.mutateAsync({
                                ruleId: data.rule.id,
                                targetRuleId: node.id,
                                rationale: `Operator rolled back ${data.rule.id} to v${idx + 1} (${node.id})`,
                              });
                              pushToast({
                                title: `Rolled back to v${idx + 1} (${node.id})`,
                                detail: `Created active rule ${res.restoredRule.id}`,
                                tone: "emerald",
                              });
                              onClose();
                            }}
                            className="h-6 px-2 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Rollback to v{idx + 1}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {data.linkedExperiments.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-emerald-700 dark:text-[#10B981] font-semibold">
                    Linked Split-Test Experiments ({data.linkedExperiments.length})
                  </div>
                  {data.linkedExperiments.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[11px]"
                    >
                      <div className="font-sans font-semibold">{exp.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {exp.stage} · {exp.status} · conf {exp.confidencePct ?? 0}%
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-slate-500 font-semibold flex items-center gap-1">
                  <History className="w-3 h-3" />
                  <span>Immutable Audit Trail ({data.auditTrail.length})</span>
                </div>
                {data.auditTrail.map((log) => (
                  <div
                    key={log.id}
                    className="p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[10px]"
                  >
                    <div className="flex justify-between">
                      <span className="font-bold text-[#E1392B]">{log.action}</span>
                      <span className="text-slate-400">{log.createdAt.slice(0, 19)}</span>
                    </div>
                    <div className="text-slate-500 truncate">
                      actor={log.actor} · target={log.entityId}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-slate-500">Lineage not found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
