import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ApprovalGateRecord,
  CopilotChatResponse,
  CopilotMode,
  ResolveApprovalResponse,
  ScreenContext,
  ToolSpecSummary,
  TrainingFeedbackRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useBrainTools(enabled: boolean) {
  return useQuery({
    queryKey: ["brain", "tools"],
    queryFn: () => apiFetch<{ tools: ToolSpecSummary[] }>("/api/brain/tools"),
    enabled,
    staleTime: 60_000,
  });
}

export function useBrainApprovals(enabled: boolean, status?: string) {
  return useQuery({
    queryKey: ["brain", "approvals", status || "all"],
    queryFn: () => {
      const qs = status ? `?status=${encodeURIComponent(status)}` : "";
      return apiFetch<{ approvals: ApprovalGateRecord[] }>(
        `/api/brain/approvals${qs}`
      );
    },
    enabled,
    refetchInterval: 10_000,
  });
}

export function useCopilotChatMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      message: string;
      mode: CopilotMode;
      threadId?: string | null;
      screenContext?: ScreenContext;
      requestedTool?: { name: string; args: Record<string, unknown> };
    }) =>
      apiFetch<CopilotChatResponse>("/api/brain/copilot/chat", {
        method: "POST",
        body: JSON.stringify({
          message: input.message,
          mode: input.mode,
          ...(input.threadId ? { threadId: input.threadId } : {}),
          ...(input.screenContext ? { screenContext: input.screenContext } : {}),
          ...(input.requestedTool ? { requestedTool: input.requestedTool } : {}),
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}

export function useResolveApprovalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      gateId: string;
      action: "approve" | "edit" | "reject";
      editedPayload?: Record<string, unknown>;
      note?: string;
    }) =>
      apiFetch<ResolveApprovalResponse>(
        `/api/brain/approvals/${encodeURIComponent(input.gateId)}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({
            action: input.action,
            ...(input.editedPayload ? { editedPayload: input.editedPayload } : {}),
            ...(input.note ? { note: input.note } : {}),
          }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["brain", "missions"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}

export function useTrainingFeedbackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      entryType: "thumbs_up" | "thumbs_down" | "swipe_file" | "buying_intent_comment";
      domain?: string;
      niche?: string;
      sourceRefId?: string;
      contentText: string;
      userNote?: string;
    }) =>
      apiFetch<{ feedback: TrainingFeedbackRecord }>("/api/brain/feedback", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "feedback"] });
      void qc.invalidateQueries({ queryKey: ["brain", "swipe-file"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}
