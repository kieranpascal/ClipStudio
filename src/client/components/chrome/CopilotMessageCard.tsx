import { Play, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import type { GuideStepPreview } from "../../../shared/types";
import { useTrainingFeedbackMutation } from "../../api/brain";
import { type CopilotChatMessage, useCopilotStore } from "../../stores/copilotStore";
import { CopilotApprovalCard } from "./CopilotApprovalCard";

interface CopilotMessageCardProps {
  message: CopilotChatMessage;
  onRunGuideStep: (step: GuideStepPreview) => void;
  isBusy: boolean;
}

export function CopilotMessageCard({
  message,
  onRunGuideStep,
  isBusy,
}: CopilotMessageCardProps) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [pendingRating, setPendingRating] = useState<"thumbs_up" | "thumbs_down">("thumbs_up");
  const [noteText, setNoteText] = useState("");
  const feedbackMutation = useTrainingFeedbackMutation();
  const { markMessageFeedback } = useCopilotStore();

  const isUser = message.role === "user";

  const submitFeedback = (
    rating: "thumbs_up" | "thumbs_down",
    note?: string
  ) => {
    feedbackMutation.mutate(
      {
        entryType: rating,
        domain: "copilot",
        sourceRefId: message.id,
        contentText: message.content.slice(0, 800),
        ...(note && note.trim() ? { userNote: note.trim() } : {}),
      },
      {
        onSuccess: () => {
          markMessageFeedback(message.id, rating);
          setNoteOpen(false);
          setNoteText("");
        },
      }
    );
  };

  if (isUser) {
    return (
      <div className="ml-6 p-2.5 rounded-xs border border-[#E1392B]/35 bg-[#E1392B]/10 text-xs text-[#0B1120] dark:text-[#F8FAFC]">
        {message.content}
      </div>
    );
  }

  return (
    <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
        <span>
          {message.provider || "local"} · {message.computeTier || "manual-free"}
        </span>
        <span className="tabular-nums">${(message.estCostUsd ?? 0).toFixed(4)}</span>
      </div>

      <p className="text-xs text-[#0B1120] dark:text-[#F8FAFC] leading-relaxed whitespace-pre-wrap">
        {message.content}
      </p>

      {/* Guide Me Interactive Step Preview Cards */}
      {message.guideSteps && message.guideSteps.length > 0 && (
        <div className="space-y-1.5">
          {message.guideSteps.map((step) => (
            <div
              key={`${message.id}-step-${step.stepNumber}`}
              className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-[#E1392B]">
                  STEP {step.stepNumber} · {step.title}
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded-[2px] font-mono text-[10px] font-semibold ${
                    step.gatePolicy === "ASK"
                      ? "bg-[#E1392B]/15 text-[#E1392B]"
                      : "bg-[#10B981]/15 text-[#10B981]"
                  }`}
                >
                  {step.gatePolicy} · ${step.estCostUsd.toFixed(2)}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {step.description}
              </p>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRunGuideStep(step)}
                className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#c83024] disabled:opacity-50"
              >
                <Play className="w-3 h-3" />
                <span>Execute Step</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tool Executions & Inline ASK Approval Cards */}
      {message.toolExecutions &&
        message.toolExecutions.map((exec, idx) => (
          <div key={`${message.id}-exec-${idx}`} className="space-y-1.5">
            {exec.approvalGate ? (
              <CopilotApprovalCard gate={exec.approvalGate} />
            ) : (
              exec.status !== "preview_only" && (
                <div className="px-2.5 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px]">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-[#10B981]">
                      {exec.toolName} ({exec.gatePolicy})
                    </span>
                    <span className="uppercase text-slate-500">{exec.status}</span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                    {exec.summary}
                  </div>
                </div>
              )
            )}
          </div>
        ))}

      {/* Inline Thumbs Up / Thumbs Down Training Feedback */}
      <div className="pt-1 border-t border-[#DCE2EC] dark:border-[#1C222F] flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-slate-500">
          {message.feedbackGiven
            ? `Saved (${message.feedbackGiven === "thumbs_up" ? "👍" : "👎"})`
            : "Train Playbook:"}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={feedbackMutation.isPending}
            onClick={() => {
              setPendingRating("thumbs_up");
              setNoteOpen(true);
            }}
            title="Thumbs Up — save positive pattern"
            className={`p-1 rounded-xs border ${
              message.feedbackGiven === "thumbs_up"
                ? "border-[#10B981] text-[#10B981]"
                : "border-transparent text-slate-500 hover:text-[#10B981]"
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={feedbackMutation.isPending}
            onClick={() => {
              setPendingRating("thumbs_down");
              setNoteOpen(true);
            }}
            title="Thumbs Down — log anti-pattern"
            className={`p-1 rounded-xs border ${
              message.feedbackGiven === "thumbs_down"
                ? "border-[#E1392B] text-[#E1392B]"
                : "border-transparent text-slate-500 hover:text-[#E1392B]"
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {noteOpen && (
        <div className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Optional 1-line training note..."
            className="flex-1 h-7 px-2 text-[11px] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <button
            type="button"
            disabled={feedbackMutation.isPending}
            onClick={() => submitFeedback(pendingRating, noteText)}
            className="h-7 px-2 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold"
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}
