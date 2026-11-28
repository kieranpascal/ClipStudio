import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AffiliateCommerceMeta,
  AffiliateOfferRecord,
  AttributionEventRecord,
  CloakedLinkRecord,
  ClippingBountyRecord,
  ClippingBountyStatus,
  OfferStatus,
  OfferTrack,
  PayoutModel,
} from "../../shared/types";
import { apiFetch } from "./client";

export interface OffersListResponse {
  offers: AffiliateOfferRecord[];
  evergreen: AffiliateOfferRecord[];
  quickTrend: AffiliateOfferRecord[];
  summary: {
    totalOffers: number;
    evergreenCount: number;
    quickTrendCount: number;
    commerceTaggedCount: number;
    avg12mLtvUsd: number;
    avgLifetimeLtvUsd: number;
    liveAttributedRevenueUsd: number;
  };
}

export interface BountiesListResponse {
  bounties: ClippingBountyRecord[];
  summary: {
    activeCount: number;
    totalPoolUsd: number;
    remainingPoolUsd: number;
    totalVerifiedViews: number;
    totalEarnedUsd: number;
  };
}

export interface AttributionsListResponse {
  events: AttributionEventRecord[];
  summary: {
    totalEvents: number;
    clicks: number;
    conversions: number;
    clawbacks: number;
    netRevenueUsd: number;
  };
}

export function useOffersQuery() {
  return useQuery({
    queryKey: ["affiliates", "offers"],
    queryFn: () => apiFetch<OffersListResponse>("/api/affiliates/offers"),
  });
}

export function useCreateOfferMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      partnerName: string;
      niche?: string;
      track: OfferTrack;
      payoutModel: PayoutModel;
      offerHook: string;
      destinationUrl: string;
      commissionPct?: number;
      cookieDays?: number;
      estEpcUsd?: number;
      est12mLtvUsd?: number;
      estLifetimeLtvUsd?: number;
      trendDecayHours?: number | null;
      couponCode?: string | null;
      amazonAsin?: string | null;
      tiktokShopSku?: string | null;
      commerceMeta?: AffiliateCommerceMeta | null;
      status?: OfferStatus;
    }) =>
      apiFetch<{ offer: AffiliateOfferRecord }>("/api/affiliates/offers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateOfferMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiFetch<{ offer: AffiliateOfferRecord }>(
        `/api/affiliates/offers/${encodeURIComponent(id)}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteOfferMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/affiliates/offers/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useBountiesQuery() {
  return useQuery({
    queryKey: ["affiliates", "bounties"],
    queryFn: () => apiFetch<BountiesListResponse>("/api/affiliates/bounties"),
  });
}

export function useCreateBountyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      brandName: string;
      platform: string;
      cpmRateUsd: number;
      totalBudgetUsd: number;
      maxPayoutPerClipUsd: number;
      requiredHashtagsOrLogo?: string | null;
      complianceRules?: string | null;
      submittedClipUrls?: string[];
      verifiedViews?: number;
      status?: ClippingBountyStatus;
    }) =>
      apiFetch<{ bounty: ClippingBountyRecord }>("/api/affiliates/bounties", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "bounties"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateBountyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiFetch<{ bounty: ClippingBountyRecord }>(
        `/api/affiliates/bounties/${encodeURIComponent(id)}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "bounties"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useRecordBountyPayoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      amountUsd,
      verifiedViews,
      clipUrl,
      notes,
    }: {
      id: string;
      amountUsd: number;
      verifiedViews?: number;
      clipUrl?: string;
      notes?: string;
    }) =>
      apiFetch<{ bounty: ClippingBountyRecord; eventId: string }>(
        `/api/affiliates/bounties/${encodeURIComponent(id)}/payout`,
        {
          method: "POST",
          body: JSON.stringify({ amountUsd, verifiedViews, clipUrl, notes }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteBountyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/affiliates/bounties/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "bounties"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useCloakedLinksQuery() {
  return useQuery({
    queryKey: ["affiliates", "links"],
    queryFn: () => apiFetch<{ links: CloakedLinkRecord[] }>("/api/affiliates/links"),
  });
}

export function useCreateCloakedLinkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      slug: string;
      label: string;
      defaultOfferId: string;
      defaultLpId?: string | null;
      subIdTemplate?: string | null;
      active?: boolean;
    }) =>
      apiFetch<{ link: CloakedLinkRecord }>("/api/affiliates/links", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateCloakedLinkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiFetch<{ link: CloakedLinkRecord }>(
        `/api/affiliates/links/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog"] });
    },
  });
}

export function useDeleteCloakedLinkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/affiliates/links/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useAttributionsQuery(eventType?: string) {
  return useQuery({
    queryKey: ["affiliates", "attributions", eventType || "all"],
    queryFn: () =>
      apiFetch<AttributionsListResponse>(
        `/api/affiliates/attributions?limit=80${eventType ? `&eventType=${encodeURIComponent(eventType)}` : ""}`
      ),
  });
}

export function useRecordCouponMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      offerId: string;
      clipId?: string | null;
      couponCode: string;
      amountUsd: number;
      platform?: string;
      externalTxId?: string;
    }) =>
      apiFetch<{ duplicate: boolean; event: AttributionEventRecord }>(
        "/api/affiliates/attributions/coupon",
        { method: "POST", body: JSON.stringify(payload) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useImportAttributionCsvMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { network: string; csvText: string; defaultOfferId?: string }) =>
      apiFetch<{
        imported: number;
        skippedDuplicates: number;
        errors: string[];
        totalRows: number;
      }>("/api/affiliates/attributions/import-csv", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useFireTestPostbackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      network: string;
      eventType: "conversion_initial" | "conversion_renewal" | "refund_clawback";
      amountUsd: number;
      offerId?: string;
      clickId?: string;
      subid?: string;
    }) =>
      apiFetch<{ duplicate: boolean; event: AttributionEventRecord }>(
        "/api/affiliates/attributions/test-postback",
        { method: "POST", body: JSON.stringify(payload) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
