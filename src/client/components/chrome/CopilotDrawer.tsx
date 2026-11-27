import { Bot, Send, ShieldAlert, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { GuideStepPreview, ScreenContext } from "../../../shared/types";
import { useBrainApprovals, useCopilotChatMutation } from "../../api/brain";
import { getWorkspaceMeta } from "../../config/workspaces";
import { useAuthStore } from "../../stores/authStore";
import { useCopilotStore } from "../../stores/copilotStore";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { CopilotApprovalCard } from "./CopilotApprovalCard";
import { CopilotMessageCard } from "./CopilotMessageCard";

export function CopilotDrawer() {
  const {
    open,
    setOpen,
    mode,
    setMode,
    width,
    setWidth,
    threadId,
    setThreadId,
    draftPrompt,
    setDraftPrompt,
    messages,
    appendMessage,
    clearThread,
  } = useCopilotStore();

  const { activeWorkspace, dashboardLens, selectedEntity } = useUiStore();
  const { selectedClipId } = useStudioStore();
  const { user } = useAuthStore();

  const ws = getWorkspaceMeta(activeWorkspace);
  const chatMutation = useCopilotChatMutation();
  const approvalsQuery = useBrainApprovals(Boolean(user) && open, "pending");
  const pendingApprovals = approvalsQuery.data?.approvals || [];

  const [resizing, setResizing] = useState(false);
  const resizeStartX = useRef(0);
  const resizeStartWidth = useRef(width);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const delta = resizeStartX.current - e.clientX;
      setWidth(resizeStartWidth.current + delta);
    };
    const onUp = () => setResizing(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [resizing, setWidth]);

  if (!open) return null;

  const effectiveEntityId = selectedEntity?.id || (activeWorkspace === "studio" ? selectedClipId : null);
  const effectiveEntityType = selectedEntity?.type || (effectiveEntityId ? "clip" : null);

  const screenContext: ScreenContext = {
    workspace: activeWorkspace,
    lens: activeWorkspace === "dashboard" ? dashboardLens : null,
    ...(effectiveEntityId ? { selectedEntityId: effectiveEntityId } : {}),
    ...(effectiveEntityType ? { selectedEntityType: effectiveEntityType } : {}),
    ...(selectedEntity?.label ? { selectedEntityLabel: selectedEntity.label } : {}),
  };

  const sendMessage = (
    text: string,
    overrideMode?: "guide" | "autonomous",
    requestedTool?: { name: string; args: Record<string, unknown> }
  ) => {
    const trimmed = text.trim();
    if (!trimmed || !user || chatMutation.isPending) return;

    const activeMode = overrideMode || mode;
    appendMessage({
      id: `usr_${Date.now().toString(36)}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    });
    setDraftPrompt("");

    chatMutation.mutate(
      {
        message: trimmed,
        mode: activeMode,
        threadId,
        screenContext,
        requestedTool,
      },
      {
        onSuccess: (res) => {
          setThreadId(res.threadId);
          appendMessage({
            id: `ast_${Date.now().toString(36)}`,
            role: "assistant",
            content: res.reply,
            mode: res.mode,
            provider: res.provider,
            model: res.model,
            computeTier: res.computeTier,
            estCostUsd: res.estCostUsd,
            guideSteps: res.guideSteps,
            toolExecutions: res.toolExecutions,
            createdAt: res.createdAt,
          });
        },
        onError: (err) => {
          appendMessage({
            id: `err_${Date.now().toString(36)}`,
            role: "assistant",
            content: `Error: ${err instanceof Error ? err.message : "Copilot request failed"}`,
            createdAt: new Date().toISOString(),
          });
        },
      }
    );
  };

  const handleRunGuideStep = (step: GuideStepPreview) => {
    sendMessage(`Execute ${step.title}`, "autonomous", {
      name: step.toolName,
      args: step.proposedArgs,
    });
  };

  const contextLabel = [
    ws.shortLabel,
    activeWorkspace === "dashboard" ? dashboardLens : null,
    selectedEntity?.label || effectiveEntityId,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <aside
      style={{ width: `${width}px` }}
      className="relative max-w-full shrink-0 border-l border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-col"
    >
      {/* Left Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize Copilot drawer"
        onMouseDown={(e) => {
          resizeStartX.current = e.clientX;
          resizeStartWidth.current = width;
          setResizing(true);
        }}
        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[#E1392B]/50 z-10"
      />

      {/* Header */}
      <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-[#E1392B] shrink-0" />
          <span className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] truncate">
            AI Director Copilot
          </span>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearThread}
              title="Clear thread"
              className="p-1 rounded-xs text-slate-500 hover:text-[#E1392B]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Copilot drawer"
            className="p-1 rounded-xs text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switch + Live Screen-Aware Context Pill */}
      <div className="p-3 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
          <span
            data-testid="copilot-context-pill"
            className="px-2 py-0.5 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] text-slate-700 dark:text-slate-200 truncate"
          >
            Context: {contextLabel}
          </span>
          <span className="text-[#10B981] font-semibold shrink-0">ASK/AUTO</span>
        </div>

        <div className="grid grid-cols-2 p-0.5 rounded-xs bg-[#E2E7F0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]">
          <button
            type="button"
            onClick={() => setMode("guide")}
            className={`py-1.5 text-[11px] font-semibold rounded-[2px] transition-colors ${
              mode === "guide"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Guide Me (Step-by-Step)
          </button>
          <button
            type="button"
            onClick={() => setMode("autonomous")}
            className={`py-1.5 text-[11px] font-semibold rounded-[2px] transition-colors ${
              mode === "autonomous"
                ? "bg-[#E1392B] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Just Do It (Autonomous)
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Quick Prompt Chips */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: "Summarize Dashboard (AUTO)", prompt: "Summarize live dashboard metrics" },
            { label: "Draft Hooks (AUTO)", prompt: "Draft 3 hooks and script beats for the current clip" },
            { label: "Reflect Hook (AUTO)", prompt: "Run 2-pass grounded reflection on hook for current clip" },
            { label: "Launch Mission (AUTO)", prompt: "Launch a 12-stage tech-ai mission with approval gates" },
            { label: "Publish Clip (ASK)", prompt: "Publish the latest clip live" },
            { label: "Send Broadcast (ASK)", prompt: "Send email broadcast to active subscribers" },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={!user || chatMutation.isPending}
              onClick={() => sendMessage(chip.prompt)}
              className="px-2 py-1 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#E1392B] text-[10px] font-mono text-slate-600 dark:text-slate-300"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Pending ASK Gates Synced from SQLite */}
        {pendingApprovals.length > 0 && messages.length === 0 && (
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase text-[#F59E0B] font-semibold flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Pending Approval Gates ({pendingApprovals.length})</span>
            </div>
            {pendingApprovals.slice(0, 3).map((gate) => (
              <CopilotApprovalCard key={gate.id} gate={gate} />
            ))}
          </div>
        )}

        {messages.length === 0 && (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5">
            <div className="font-mono text-[11px] font-semibold text-[#E1392B]">
              HYBRID ROUTER + TOOL REGISTRY ACTIVE
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              In <strong>Guide Me</strong>, every tool renders an interactive step preview card before execution. In <strong>Just Do It</strong>, AUTO tools execute immediately while ASK-gated actions pause for your Approve / Edit / Reject sign-off.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <CopilotMessageCard
            key={msg.id}
            message={msg}
            onRunGuideStep={handleRunGuideStep}
            isBusy={chatMutation.isPending}
          />
        ))}
      </div>

      {/* Input Footer */}
      <div className="p-3 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2">
        <div className="flex gap-2">
          <textarea
            rows={2}
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(draftPrompt);
              }
            }}
            placeholder={
              user
                ? "Ask Copilot to inspect, draft, or queue an action..."
                : "Sign in to unlock Copilot tools..."
            }
            disabled={!user}
            className="flex-1 p-2 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] placeholder:text-slate-400 resize-none"
          />
          <button
            type="button"
            disabled={!user || !draftPrompt.trim() || chatMutation.isPending}
            onClick={() => sendMessage(draftPrompt)}
            className="w-10 rounded-xs bg-[#E1392B] text-white flex items-center justify-center hover:bg-[#c83024] disabled:opacity-50"
            title="Send to Copilot"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>Mode: {mode === "guide" ? "Guide Me" : "Autonomous"}</span>
          <span>Width: {width}px · ⌘J</span>
        </div>
      </div>
    </aside>
  );
}
