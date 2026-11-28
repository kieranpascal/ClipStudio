import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { experiments } from "./brain";

export const affiliateOffers = sqliteTable("affiliate_offers", {
  id: text("id").primaryKey(),
  partnerName: text("partner_name").notNull(),
  niche: text("niche"),
  track: text("track").notNull().default("evergreen_recurring"),
  payoutModel: text("payout_model").notNull().default("monthly_recurring"),
  offerHook: text("offer_hook").notNull(),
  destinationUrl: text("destination_url").notNull(),
  commissionPct: real("commission_pct").notNull().default(0),
  cookieDays: integer("cookie_days").notNull().default(30),
  estEpcUsd: real("est_epc_usd").notNull().default(0),
  est12mLtvUsd: real("est_12m_ltv_usd").notNull().default(0),
  estLifetimeLtvUsd: real("est_lifetime_ltv_usd").notNull().default(0),
  trendDecayHours: integer("trend_decay_hours"),
  couponCode: text("coupon_code"),
  amazonAsin: text("amazon_asin"),
  tiktokShopSku: text("tiktok_shop_sku"),
  bountyPoolUsd: real("bounty_pool_usd"),
  bountyCpmUsd: real("bounty_cpm_usd"),
  bountyMaxPayoutUsd: real("bounty_max_payout_usd"),
  bountyRequirementsJson: text("bounty_requirements_json", { mode: "json" }).$type<Record<string, unknown>>(),
  commerceMetaJson: text("commerce_meta_json", { mode: "json" }).$type<Record<string, unknown>>(),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
});

export const clippingBounties = sqliteTable("clipping_bounties", {
  id: text("id").primaryKey(),
  brandName: text("brand_name").notNull(),
  platform: text("platform").notNull().default("TikTok"),
  cpmRateUsd: real("cpm_rate_usd").notNull().default(1.5),
  totalBudgetUsd: real("total_budget_usd").notNull().default(5000),
  maxPayoutPerClipUsd: real("max_payout_per_clip_usd").notNull().default(500),
  requiredHashtagsOrLogo: text("required_hashtags_or_logo"),
  complianceRules: text("compliance_rules"),
  submittedClipUrlsJson: text("submitted_clip_urls_json", { mode: "json" }).$type<string[]>(),
  verifiedViews: integer("verified_views").notNull().default(0),
  earnedUsd: real("earned_usd").notNull().default(0),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const emailSequences = sqliteTable("email_sequences", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  niche: text("niche"),
  triggerLpId: text("trigger_lp_id"),
  linkedOfferId: text("linked_offer_id"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const landingPages = sqliteTable("landing_pages", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  niche: text("niche"),
  headline: text("headline").notNull(),
  subheadline: text("subheadline"),
  leadMagnetTitle: text("lead_magnet_title").notNull(),
  leadMagnetUrl: text("lead_magnet_url"),
  ctaButtonText: text("cta_button_text").notNull(),
  linkedOfferId: text("linked_offer_id").references(() => affiliateOffers.id, { onDelete: "set null" }),
  linkedSequenceId: text("linked_sequence_id").references(() => emailSequences.id, { onDelete: "set null" }),
  postOptinSlotJson: text("post_optin_slot_json", { mode: "json" }).$type<Record<string, unknown>>(),
  experimentId: text("experiment_id").references(() => experiments.id, { onDelete: "set null" }),
  disclosureText: text("disclosure_text"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const cloakedLinks = sqliteTable("cloaked_links", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  label: text("label").notNull(),
  defaultOfferId: text("default_offer_id")
    .notNull()
    .references(() => affiliateOffers.id, { onDelete: "cascade" }),
  defaultLpId: text("default_lp_id").references(() => landingPages.id, { onDelete: "set null" }),
  experimentId: text("experiment_id").references(() => experiments.id, { onDelete: "set null" }),
  subIdTemplate: text("sub_id_template"),
  fallbackOfferId: text("fallback_offer_id"),
  fallbackUrl: text("fallback_url"),
  geoRoutingJson: text("geo_routing_json", { mode: "json" }).$type<Record<string, string>>(),
  deviceRoutingJson: text("device_routing_json", { mode: "json" }).$type<{
    mobile?: string;
    desktop?: string;
  }>(),
  failoverActive: integer("failover_active", { mode: "boolean" }).notNull().default(false),
  failoverReason: text("failover_reason"),
  clickCount: integer("click_count").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const subscribers = sqliteTable("subscribers", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name"),
  sourceClipId: text("source_clip_id"),
  sourceLinkId: text("source_link_id"),
  sourceLpId: text("source_lp_id"),
  tagsJson: text("tags_json", { mode: "json" }).$type<string[]>(),
  status: text("status").notNull().default("active"),
  unsubscribeToken: text("unsubscribe_token").notNull(),
  createdAt: text("created_at").notNull(),
});

export const emailSteps = sqliteTable("email_steps", {
  id: text("id").primaryKey(),
  sequenceId: text("sequence_id")
    .notNull()
    .references(() => emailSequences.id, { onDelete: "cascade" }),
  stepOrder: integer("step_order").notNull(),
  delayHours: integer("delay_hours").notNull().default(0),
  subjectA: text("subject_a").notNull(),
  subjectB: text("subject_b"),
  bodyMarkdown: text("body_markdown").notNull(),
  ctaLinkId: text("cta_link_id"),
  ctaLinkSlug: text("cta_link_slug"),
  experimentId: text("experiment_id"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const emailDeliveries = sqliteTable("email_deliveries", {
  id: text("id").primaryKey(),
  subscriberId: text("subscriber_id")
    .notNull()
    .references(() => subscribers.id, { onDelete: "cascade" }),
  stepId: text("step_id")
    .notNull()
    .references(() => emailSteps.id, { onDelete: "cascade" }),
  variantKey: text("variant_key").notNull().default("A"),
  transport: text("transport").notNull().default("sandbox"),
  status: text("status").notNull().default("queued"),
  subject: text("subject"),
  recipientEmail: text("recipient_email"),
  renderedHtml: text("rendered_html"),
  renderedText: text("rendered_text"),
  errorMessage: text("error_message"),
  openedAt: text("opened_at"),
  clickedAt: text("clicked_at"),
  sentAt: text("sent_at"),
  createdAt: text("created_at"),
});

export const sponsorsAndMediakit = sqliteTable("sponsors_and_mediakit", {
  id: text("id").primaryKey(),
  recordType: text("record_type").notNull().default("sponsor_deal"),
  brand: text("brand").notNull(),
  niche: text("niche"),
  dealModel: text("deal_model"),
  spendUsd: real("spend_usd").notNull().default(0),
  estMonthlyUsd: real("est_monthly_usd").notNull().default(0),
  avg30dRoiPct: real("avg_30d_roi_pct").notNull().default(0),
  ctaHook: text("cta_hook"),
  status: text("status").notNull().default("prospect"),
  mediakitConfigJson: text("mediakit_config_json", { mode: "json" }).$type<Record<string, unknown>>(),
  updatedAt: text("updated_at").notNull(),
});
