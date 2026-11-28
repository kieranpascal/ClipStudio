import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  EmailDeliveryRecord,
  EmailSequenceRecord,
  EmailSettingsConfig,
  EmailStepRecord,
  LandingPageRecord,
  MediaKitConfig,
  MediaKitLivePayload,
  PostOptInMonetizationSlot,
  SponsorMediaKitRecord,
  SubscriberRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useLandingPagesQuery() {
  return useQuery({
    queryKey: ["funnels", "pages"],
    queryFn: () => apiFetch<{ pages: LandingPageRecord[] }>("/api/funnels/pages"),
  });
}

export function useCreateLandingPageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      slug: string;
      niche?: string;
      headline: string;
      subheadline?: string | null;
      leadMagnetTitle: string;
      leadMagnetUrl?: string | null;
      ctaButtonText?: string;
      linkedOfferId?: string | null;
      linkedSequenceId?: string | null;
      postOptinSlot?: PostOptInMonetizationSlot | null;
      disclosureText?: string | null;
      active?: boolean;
    }) =>
      apiFetch<{ page: LandingPageRecord }>("/api/funnels/pages", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateLandingPageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiFetch<{ page: LandingPageRecord }>(`/api/funnels/pages/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteLandingPageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/funnels/pages/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useEmailSequencesQuery() {
  return useQuery({
    queryKey: ["funnels", "sequences"],
    queryFn: () =>
      apiFetch<{ sequences: EmailSequenceRecord[]; emailSettings: EmailSettingsConfig }>(
        "/api/funnels/sequences"
      ),
  });
}

export function useCreateEmailSequenceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      niche?: string | null;
      triggerLpId?: string | null;
      linkedOfferId?: string | null;
      active?: boolean;
    }) =>
      apiFetch<{ sequence: EmailSequenceRecord }>("/api/funnels/sequences", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useAddEmailStepMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sequenceId,
      step,
    }: {
      sequenceId: string;
      step: {
        delayDays: number;
        subjectA: string;
        subjectB?: string | null;
        bodyMarkdown: string;
        ctaLinkSlug?: string | null;
        active?: boolean;
      };
    }) =>
      apiFetch<{ step: EmailStepRecord }>(
        `/api/funnels/sequences/${encodeURIComponent(sequenceId)}/steps`,
        { method: "POST", body: JSON.stringify(step) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
    },
  });
}

export function useDeleteEmailStepMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stepId: string) =>
      apiFetch<{ deleted: boolean }>(`/api/funnels/steps/${encodeURIComponent(stepId)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
    },
  });
}

export function useSubscribersQuery() {
  return useQuery({
    queryKey: ["funnels", "subscribers"],
    queryFn: () => apiFetch<{ subscribers: SubscriberRecord[] }>("/api/funnels/subscribers"),
  });
}

export function useUnsubscribeSubscriberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ subscriber: SubscriberRecord }>(
        `/api/funnels/subscribers/${encodeURIComponent(id)}/unsubscribe`,
        { method: "POST" }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "subscribers"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useSandboxInboxQuery() {
  return useQuery({
    queryKey: ["funnels", "sandbox-inbox"],
    queryFn: () =>
      apiFetch<{ deliveries: EmailDeliveryRecord[]; settings: EmailSettingsConfig }>(
        "/api/funnels/sandbox-inbox"
      ),
  });
}

export function useSendTestDripMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { sequenceId: string; stepId?: string; recipientEmail: string }) =>
      apiFetch<{ delivery: EmailDeliveryRecord }>("/api/funnels/sandbox-inbox/test-drip", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "sandbox-inbox"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "subscribers"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateEmailSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: EmailSettingsConfig) =>
      apiFetch<{ emailSettings: EmailSettingsConfig }>("/api/funnels/email-settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
    },
  });
}

export function useSponsorsQuery() {
  return useQuery({
    queryKey: ["sponsors", "deals"],
    queryFn: () => apiFetch<{ sponsors: SponsorMediaKitRecord[] }>("/api/sponsors"),
  });
}

export function useCreateSponsorMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ sponsor: SponsorMediaKitRecord }>("/api/sponsors", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["sponsors"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteSponsorMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/sponsors/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["sponsors"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useMediaKitQuery() {
  return useQuery({
    queryKey: ["sponsors", "mediakit"],
    queryFn: () => apiFetch<MediaKitLivePayload>("/api/sponsors/mediakit"),
  });
}

export function useUpdateMediaKitMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MediaKitConfig) =>
      apiFetch<{ config: MediaKitConfig; payload: MediaKitLivePayload }>(
        "/api/sponsors/mediakit",
        { method: "PUT", body: JSON.stringify(payload) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["sponsors", "mediakit"] });
    },
  });
}
