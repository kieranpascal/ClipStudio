import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ConversionFunnelDiagnosticsResponse,
  DmTriggerVariantRecord,
  DmVariantSliceRow,
  LeadMagnetAnalyticsResponse,
  LeadMagnetRecord,
  UpsellTriggerEventRecord,
  WatchdogAutoHealResult,
  WatchdogProbeEntityType,
  WatchdogProbeLogRecord,
  WatchdogProbeRunResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useDmTriggerVariantsQuery(triggerId: string) {
  return useQuery({
    queryKey: ["revenue", "dm-variants", triggerId],
    enabled: Boolean(triggerId),
    queryFn: () =>
      apiFetch<{
        triggerId: string;
        variants: DmTriggerVariantRecord[];
        contextualSlices: DmVariantSliceRow[];
      }>(`/api/revenue/dm-triggers/${encodeURIComponent(triggerId)}/variants`),
  });
}

export function useCreateDmTriggerVariantMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      triggerId,
      ...payload
    }: {
      triggerId: string;
      label: string;
      dmMessageBody: string;
      ctaPath?: string | null;
      active?: boolean;
    }) =>
      apiFetch<{ variant: DmTriggerVariantRecord }>(
        `/api/revenue/dm-triggers/${encodeURIComponent(triggerId)}/variants`,
        { method: "POST", body: JSON.stringify(payload) }
      ),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-variants", vars.triggerId] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useDeleteDmTriggerVariantMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ triggerId, variantId }: { triggerId: string; variantId: string }) =>
      apiFetch<{ deleted: boolean }>(
        `/api/revenue/dm-triggers/${encodeURIComponent(triggerId)}/variants/${encodeURIComponent(variantId)}`,
        { method: "DELETE" }
      ),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-variants", vars.triggerId] });
    },
  });
}

export function useRecordDmVariantConversionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      triggerId,
      variantId,
      revenueUsd,
      platform,
      geoCountry,
      deviceType,
    }: {
      triggerId: string;
      variantId: string;
      revenueUsd?: number;
      platform?: string;
      geoCountry?: string;
      deviceType?: "mobile" | "desktop";
    }) =>
      apiFetch<{ variant: DmTriggerVariantRecord }>(
        `/api/revenue/dm-triggers/${encodeURIComponent(triggerId)}/variants/${encodeURIComponent(variantId)}/record-conversion`,
        {
          method: "POST",
          body: JSON.stringify({ revenueUsd, platform, geoCountry, deviceType }),
        }
      ),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-variants", vars.triggerId] });
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-triggers"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useLeadMagnetAnalyticsQuery() {
  return useQuery({
    queryKey: ["revenue", "lead-magnets-analytics"],
    queryFn: () => apiFetch<LeadMagnetAnalyticsResponse>("/api/revenue/lead-magnets/analytics"),
  });
}

export function useUpdateLeadMagnetSplitTestMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      headlineVariantB,
      ctaVariantB,
    }: {
      id: string;
      headlineVariantB?: string | null;
      ctaVariantB?: string | null;
    }) =>
      apiFetch<{ magnet: LeadMagnetRecord }>(
        `/api/revenue/lead-magnets/${encodeURIComponent(id)}/split-test`,
        { method: "PATCH", body: JSON.stringify({ headlineVariantB, ctaVariantB }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "lead-magnets"] });
      void qc.invalidateQueries({ queryKey: ["revenue", "lead-magnets-analytics"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useWatchdogProbeLogsQuery() {
  return useQuery({
    queryKey: ["revenue", "watchdog-probes"],
    queryFn: () => apiFetch<{ logs: WatchdogProbeLogRecord[] }>("/api/revenue/watchdog/probes"),
  });
}

export function useRunWatchdogProbeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      entityType?: WatchdogProbeEntityType;
      entityId?: string;
      dryRun?: boolean;
      simulateStatus?: number;
    }) =>
      apiFetch<WatchdogProbeRunResponse>("/api/revenue/watchdog/probe", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog-probes"] });
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useAutoHealWatchdogMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      entityId,
      entityType,
    }: {
      entityId: string;
      entityType?: "cloaked_link" | "clipping_bounty" | "affiliate_offer";
    }) =>
      apiFetch<WatchdogAutoHealResult>(
        `/api/revenue/watchdog/auto-heal/${encodeURIComponent(entityId)}`,
        {
          method: "POST",
          body: JSON.stringify({ entityType, confirmOwnerAction: true, autonomous: false }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog"] });
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog-probes"] });
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
      void qc.invalidateQueries({ queryKey: ["affiliates", "bounties"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useOfferLadderEventsQuery(ladderId?: string) {
  const qs = ladderId ? `?ladderId=${encodeURIComponent(ladderId)}` : "";
  return useQuery({
    queryKey: ["funnels", "offer-ladder-events", ladderId || "all"],
    queryFn: () =>
      apiFetch<{ events: UpsellTriggerEventRecord[] }>(`/api/funnels/offer-ladders/events${qs}`),
  });
}

export function useTriggerOfferLadderUpsellMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ladderId,
      subscriberEmail,
      liveSend = false,
    }: {
      ladderId: string;
      subscriberEmail?: string;
      liveSend?: boolean;
    }) =>
      apiFetch<{ status: string; triggeredCount: number; deliveryIds: string[] }>(
        `/api/funnels/offer-ladders/${encodeURIComponent(ladderId)}/trigger-upsell`,
        { method: "POST", body: JSON.stringify({ subscriberEmail, liveSend }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "offer-ladder-events"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "sandbox-inbox"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "conversion-diagnostics"] });
    },
  });
}

export function useConversionFunnelDiagnosticsQuery() {
  return useQuery({
    queryKey: ["funnels", "conversion-diagnostics"],
    queryFn: () =>
      apiFetch<ConversionFunnelDiagnosticsResponse>("/api/funnels/conversion-diagnostics"),
  });
}
