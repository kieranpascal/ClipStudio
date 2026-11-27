import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  MissionAdvanceResponse,
  MissionAutonomyMode,
  MissionPreset,
  MissionRecord,
  MissionStageGateMode,
  MissionStageId,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useMissionsList(enabled: boolean) {
  return useQuery({
    queryKey: ["brain", "missions"],
    queryFn: () =>
      apiFetch<{ missions: MissionRecord[]; presets: MissionPreset[] }>(
        "/api/brain/missions"
      ),
    enabled,
    refetchInterval: 15_000,
  });
}

export function useStartMissionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      prompt: string;
      nicheFocus?: string;
      platform?: string;
      autonomyMode: MissionAutonomyMode;
      scheduleCadence?: string;
      autoStart?: boolean;
    }) =>
      apiFetch<MissionAdvanceResponse>("/api/brain/missions/start", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "missions"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useAdvanceMissionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      missionId: string;
      mode: "step" | "until-gate" | "full-auto";
    }) =>
      apiFetch<MissionAdvanceResponse>(
        `/api/brain/missions/${encodeURIComponent(input.missionId)}/advance`,
        {
          method: "POST",
          body: JSON.stringify({ mode: input.mode }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "missions"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateMissionConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      missionId: string;
      autonomyMode?: MissionAutonomyMode;
      scheduleCadence?: string | null;
      selectedIdeaId?: string;
      toggleGateStageId?: MissionStageId;
      stageGateMode?: MissionStageGateMode;
    }) => {
      const { missionId, ...body } = input;
      return apiFetch<{ mission: MissionRecord }>(
        `/api/brain/missions/${encodeURIComponent(missionId)}/config`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "missions"] });
    },
  });
}
