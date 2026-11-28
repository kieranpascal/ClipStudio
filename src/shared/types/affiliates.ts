export type OfferTrack = "evergreen_recurring" | "quick_trend" | "clipping_bounty";

export type PayoutModel =
  | "monthly_recurring"
  | "yearly_recurring"
  | "lifetime_revshare"
  | "cpa_onetime"
  | "cpm_bounty";

export type OfferStatus = "active" | "testing" | "paused" | "expired";

export interface AffiliateCommerceMeta {
  productTagChecklist: {
    ytShoppingTagged: boolean;
    tiktokShopTagged: boolean;
    pinnedCommentAdded: boolean;
  };
  haloNotes?: string;
  monthlyChurnPct?: number;
  clawbackWindowDays?: number;
}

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
  commerceMeta?: AffiliateCommerceMeta | null;
  clicksCount?: number;
  conversionsCount?: number;
  realRevenueUsd?: number;
  status: OfferStatus;
  createdAt: string;
}

export type ClippingBountyStatus = "active" | "paused" | "paid_out" | "expired";

export interface ClippingBountyRecord {
  id: string;
  brandName: string;
  platform: string;
  cpmRateUsd: number;
  totalBudgetUsd: number;
  maxPayoutPerClipUsd: number;
  requiredHashtagsOrLogo: string | null;
  complianceRules: string | null;
  submittedClipUrls: string[];
  verifiedViews: number;
  earnedUsd: number;
  projectedPayoutUsd: number;
  verifiedPayoutUsd: number;
  remainingBudgetUsd: number;
  status: ClippingBountyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CloakedLinkRecord {
  id: string;
  slug: string;
  label: string;
  defaultOfferId: string;
  defaultLpId: string | null;
  experimentId: string | null;
  subIdTemplate: string | null;
  fallbackOfferId?: string | null;
  fallbackUrl?: string | null;
  geoRouting?: Record<string, string> | null;
  deviceRouting?: { mobile?: string; desktop?: string } | null;
  failoverActive?: boolean;
  failoverReason?: string | null;
  clickCount: number;
  active: boolean;
  createdAt: string;
}

export interface PostOptInMonetizationSlot {
  enabled: boolean;
  provider: "beehiiv" | "sparkloop" | "upsell";
  headline: string;
  description: string;
  ctaLabel: string;
  targetUrl: string;
  estCpaUsd: number;
  badgeText?: string;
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
  postOptinSlot: PostOptInMonetizationSlot | Record<string, unknown> | null;
  experimentId: string | null;
  disclosureText: string | null;
  viewsCount?: number;
  optinsCount?: number;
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

export interface EmailStepRecord {
  id: string;
  sequenceId: string;
  stepOrder: number;
  delayHours: number;
  delayDays: number;
  subjectA: string;
  subjectB: string | null;
  bodyMarkdown: string;
  ctaLinkId: string | null;
  ctaLinkSlug: string | null;
  experimentId: string | null;
  active: boolean;
}

export interface EmailSequenceRecord {
  id: string;
  name: string;
  niche: string | null;
  triggerLpId: string | null;
  linkedOfferId: string | null;
  active: boolean;
  createdAt: string;
  steps: EmailStepRecord[];
}

export type EmailDeliveryStatus =
  | "queued"
  | "sandbox_rendered"
  | "sent"
  | "sandbox_logged"
  | "failed"
  | "skipped_unsubscribed";

export interface EmailDeliveryRecord {
  id: string;
  subscriberId: string;
  stepId: string;
  variantKey: "A" | "B";
  transport: "sandbox" | "smtp" | "resend" | "brevo";
  status: EmailDeliveryStatus;
  subject: string | null;
  recipientEmail: string | null;
  renderedHtml: string | null;
  renderedText: string | null;
  errorMessage: string | null;
  openedAt: string | null;
  clickedAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
}

export interface EmailSettingsConfig {
  liveEmailSendingEnabled: boolean;
  provider: "sandbox" | "smtp" | "resend" | "brevo";
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
}

export interface SponsorDealDetail {
  deliverables?: string[];
  invoiceStatus?: "draft" | "sent" | "paid" | "overdue";
  burnRateCtrPer100Usd?: number;
  linkedClipIds?: string[];
  notes?: string;
}

export interface MediaKitConfig {
  creatorName: string;
  handle: string;
  tagline: string;
  niche: string;
  contactEmail: string;
  basePostRateUsd: number;
  usageRightsPct: number;
  exclusivityPct: number;
  bundlePostsCount: number;
  bundleDiscountPct: number;
  featuredNiches: string[];
}

export interface MediaKitLivePayload {
  config: MediaKitConfig;
  metrics: {
    totalClips: number;
    publishedClips: number;
    totalClipViews: number;
    totalLinkClicks: number;
    totalLpViews: number;
    totalSubscribers: number;
    totalConversions: number;
    liveAttributedRevenueUsd: number;
    activePartnersCount: number;
  };
  rateCard: {
    singlePostUsd: number;
    withUsageRightsUsd: number;
    withExclusivityUsd: number;
    fullBuyoutUsd: number;
    bundleTotalUsd: number;
    bundlePerPostUsd: number;
    bundleSavingsUsd: number;
  };
  activeSponsors: Array<{
    id: string;
    brand: string;
    niche: string | null;
    dealModel: string | null;
    status: string;
  }>;
  generatedAt: string;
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
