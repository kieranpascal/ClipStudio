import { Check, Pencil, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import type { ApprovalGateRecord } from "../../../shared/types";
import { useResolveApprovalMutation } from "../../api/brain";
import { useCopilotStore } from "../../stores/copilotStore";

interface CopilotApprovalCardProps {
  gate: ApprovalGateRecord;
}

export function CopilotApprovalCard({ gate }: CopilotApprovalCardProps) {
  const [editing, setEditing] = useState(false);
  const [jsonText, setJsonText] = useState(
    JSON.stringify(gate.toolArgs || {}, null, 2)
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const resolveMutation = useResolveApprovalMutation();
  const { updateApprovalGateInMessages } = useCopilotStore();

  const isPending = gate.status === "pending";

  const handleResolve = (action: "approve" | "edit" | "reject") => {
    setParseError(null);
    let editedPayload: Record<string, unknown> | undefined;

    if (action === "edit") {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          setParseError("Edited arguments must be a JSON object.");
          return;
        }
        editedPayload = parsed as Record<string, unknown>;
      } catch {
        setParseError("Invalid JSON syntax.");
        return;
      }
    }

    resolveMutation.mutate(
      { gateId: gate.id, action, editedPayload },
      {
        onSuccess: (res) => {
          setEditing(false);
          updateApprovalGateInMessages(res.gate);
        },
      }
    );
  };

  return (
    <div
      className={`p-2.5 rounded-xs border space-y-2 ${
        isPending
          ? "border-[#F59E0B]/60 bg-amber-500/10"
          : gate.status === "rejected"
            ? "border-[#E1392B]/40 bg-[#E1392B]/5"
            : "border-[#10B981]/40 bg-emerald-500/5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#F59E0B]">
          <ShieldAlert className="w-3 h-3" />
          ASK GATE · {gate.toolName}
        </span>
        <span className="px-1.5 py-0.2 rounded-[2px] bg-white/80 dark:bg-[#080A0F] font-mono text-[10px] font-semibold tabular-nums">
          ${gate.estCostUsd.toFixed(2)} est · {gate.status}
        </span>
      </div>

      <p className="text-[11px] text-[#0B1120] dark:text-[#F8FAFC] leading-snug">
        {gate.previewSummary}
      </p>

      {editing && isPending && (
        <div className="space-y-1">
          <textarea
            rows={4}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full p-2 font-mono text-[11px] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#080A0F] text-[#0B1120] dark:text-[#F8FAFC]"
          />
          {parseError && (
            <div className="text-[10px] font-mono text-[#E1392B]">{parseError}</div>
          )}
        </div>
      )}

      {isPending ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {!editing ? (
            <>
              <button
                type="button"
                disabled={resolveMutation.isPending}
                onClick={() => handleResolve("approve")}
                className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
              >
                <Check className="w-3 h-3" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={resolveMutation.isPending}
                onClick={() => setEditing(true)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                disabled={resolveMutation.isPending}
                onClick={() => handleResolve("reject")}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold text-[#E1392B] inline-flex items-center gap-1 disabled:opacity-50"
              >
                <X className="w-3 h-3" />
                <span>Reject</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={resolveMutation.isPending}
                onClick={() => handleResolve("edit")}
                className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                <span>Save & Approve</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px]"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="font-mono text-[10px] text-slate-500">
          Resolved ({gate.status}) · logged to immutable audit_logs
        </div>
      )}
    </div>
  );
}
