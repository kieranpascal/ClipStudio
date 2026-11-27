export type OfferTrack = "evergreen_recurring" | "quick_trend" | "clipping_bounty";

export type PayoutModel =
  | "monthly_recurring"
  | "yearly_recurring"
  | "lifetime_revshare"
  | "cpa_onetime"
  | "cpm_bounty";

export type OfferStatus = "active" | "testing" | "paused" | "expired";

export interface AffiliateOfferRecord {
  id: string;
  partnerName: string;
  niche: string | null;
  track: OfferTrack;
  payoutModel: PayoutModel;
  offerHook: string;
  destinationUrl: string;
  commissionPct: number;
  cookieDays: number;
  estEpcUsd: number;
  est12mLtvUsd: number;
  estLifetimeLtvUsd: number;
  trendDecayHours: number | null;
  couponCode: string | null;
  amazonAsin: string | null;
  tiktokShopSku: string | null;
  bountyPoolUsd: number | null;
  bountyCpmUsd: number | null;
  bountyMaxPayoutUsd: number | null;
  bountyRequirements: Record<string, unknown> | null;
  status: OfferStatus;
  createdAt: string;
}

export interface CloakedLinkRecord {
  id: string;
  slug: string;
  label: string;
  defaultOfferId: string;
  defaultLpId: string | null;
  experimentId: string | null;
  subIdTemplate: string | null;
  active: boolean;
  createdAt: string;
}

export interface LandingPageRecord {
  id: string;
  slug: string;
  niche: string | null;
  headline: string;
  subheadline: string | null;
  leadMagnetTitle: string;
  leadMagnetUrl: string | null;
  ctaButtonText: string;
  linkedOfferId: string | null;
  linkedSequenceId: string | null;
  postOptinSlot: Record<string, unknown> | null;
  experimentId: string | null;
  disclosureText: string | null;
  active: boolean;
  createdAt: string;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  firstName: string | null;
  sourceClipId: string | null;
  sourceLinkId: string | null;
  sourceLpId: string | null;
  tags: string[] | null;
  status: "active" | "unsubscribed" | "bounced";
  unsubscribeToken: string;
  createdAt: string;
}

export interface SponsorMediaKitRecord {
  id: string;
  recordType: "sponsor_deal" | "media_kit_profile";
  brand: string;
  niche: string | null;
  dealModel: string | null;
  spendUsd: number;
  estMonthlyUsd: number;
  avg30dRoiPct: number;
  ctaHook: string | null;
  status: string;
  mediakitConfig: Record<string, unknown> | null;
  updatedAt: string;
}
