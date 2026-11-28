import crypto from "node:crypto";
import { eq, or } from "drizzle-orm";
import type {
  CloakedLinkRecord,
  CloneFunnelStackResponse,
  ExperimentWithMetrics,
  LandingPageRecord,
} from "../../../shared/types";
import { db, sqlite } from "../../db/client";
import { cloakedLinks, landingPages } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { normalizeSlug } from "../affiliates/urlSafety";
import { createExperiment } from "../experiments/service";
import { findLandingPageBySlug } from "./pagesService";

function generateUniqueLpSlug(base: string): string {
  const clean = normalizeSlug(base) || "funnel";
  for (let i = 2; i < 100; i++) {
    const candidate = `${clean}-v${i}`;
    if (!findLandingPageBySlug(candidate)) return candidate;
  }
  return `${clean}-${crypto.randomBytes(2).toString("hex")}`;
}

function generateUniqueGoSlug(base: string): string {
  const clean = normalizeSlug(base) || "go";
  for (let i = 2; i < 100; i++) {
    const candidate = `${clean}-v${i}`;
    const existing = db
      .select()
      .from(cloakedLinks)
      .where(or(eq(cloakedLinks.slug, candidate), eq(cloakedLinks.slug, `/${candidate}`)))
      .get();
    if (!existing) return candidate;
  }
  return `${clean}-${crypto.randomBytes(2).toString("hex")}`;
}

function toLandingPageRecord(row: typeof landingPages.$inferSelect): LandingPageRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    niche: row.niche,
    headline: row.headline,
    subheadline: row.subheadline,
    leadMagnetTitle: row.leadMagnetTitle,
    leadMagnetUrl: row.leadMagnetUrl,
    ctaButtonText: row.ctaButtonText,
    linkedOfferId: row.linkedOfferId,
    linkedSequenceId: row.linkedSequenceId,
    postOptinSlot: (row.postOptinSlotJson ?? null) as LandingPageRecord["postOptinSlot"],
    experimentId: row.experimentId,
    disclosureText: row.disclosureText,
    viewsCount: 0,
    optinsCount: 0,
    active: row.active,
    createdAt: row.createdAt,
  };
}

function toCloakedLinkRecord(row: typeof cloakedLinks.$inferSelect): CloakedLinkRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    label: row.label,
    defaultOfferId: row.defaultOfferId,
    defaultLpId: row.defaultLpId,
    experimentId: row.experimentId,
    subIdTemplate: row.subIdTemplate,
    clickCount: row.clickCount,
    active: row.active,
    createdAt: row.createdAt,
  };
}

export function cloneFunnelStack(
  input: {
    sourceLandingPageId: string;
    newSlugBase?: string;
    cloneCloakedLink?: boolean;
    attachExperiment?: boolean;
    experimentScope?: "landing_page_bandit" | "cloaked_link_bandit";
    experimentName?: string;
  },
  actorUserId?: string
): CloneFunnelStackResponse {
  const result = sqlite.transaction(() => {
    const sourceLp = db
      .select()
      .from(landingPages)
      .where(eq(landingPages.id, input.sourceLandingPageId))
      .get();
    if (!sourceLp) {
      throw new Error("SOURCE_LANDING_PAGE_NOT_FOUND");
    }

    const sourceLink =
      db
        .select()
        .from(cloakedLinks)
        .where(eq(cloakedLinks.defaultLpId, sourceLp.id))
        .get() ||
      (sourceLp.linkedOfferId
        ? db
            .select()
            .from(cloakedLinks)
            .where(eq(cloakedLinks.defaultOfferId, sourceLp.linkedOfferId))
            .get()
        : undefined) ||
      null;

    const now = new Date().toISOString();
    const clonedLpId = `lp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const clonedLpSlug = generateUniqueLpSlug(input.newSlugBase || sourceLp.slug);

    db.insert(landingPages)
      .values({
        id: clonedLpId,
        slug: clonedLpSlug,
        niche: sourceLp.niche,
        headline: `${sourceLp.headline} (Clone)`,
        subheadline: sourceLp.subheadline,
        leadMagnetTitle: sourceLp.leadMagnetTitle,
        leadMagnetUrl: sourceLp.leadMagnetUrl,
        ctaButtonText: sourceLp.ctaButtonText,
        linkedOfferId: sourceLp.linkedOfferId,
        linkedSequenceId: sourceLp.linkedSequenceId,
        postOptinSlotJson: sourceLp.postOptinSlotJson,
        experimentId: null,
        disclosureText: sourceLp.disclosureText,
        active: sourceLp.active,
        createdAt: now,
      })
      .run();

    let clonedLinkRow: typeof cloakedLinks.$inferSelect | null = null;
    if (input.cloneCloakedLink !== false && (sourceLink || sourceLp.linkedOfferId)) {
      const clonedLinkId = `go_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      const clonedGoSlug = generateUniqueGoSlug(
        input.newSlugBase || sourceLink?.slug || sourceLp.slug
      );
      db.insert(cloakedLinks)
        .values({
          id: clonedLinkId,
          slug: clonedGoSlug,
          label: `${sourceLink?.label || sourceLp.leadMagnetTitle} (Clone)`,
          defaultOfferId: sourceLink?.defaultOfferId || sourceLp.linkedOfferId!,
          defaultLpId: clonedLpId,
          experimentId: null,
          subIdTemplate: sourceLink?.subIdTemplate ?? "{clipId}_{platform}_{variant}",
          clickCount: 0,
          active: true,
          createdAt: now,
        })
        .run();
      clonedLinkRow = db.select().from(cloakedLinks).where(eq(cloakedLinks.id, clonedLinkId)).get()!;
    }

    let experiment: ExperimentWithMetrics | null = null;
    if (input.attachExperiment) {
      const scope = input.experimentScope ?? "landing_page_bandit";
      const isLpBandit = scope === "landing_page_bandit";
      experiment = createExperiment(
        {
          name:
            input.experimentName?.trim() ||
            `Funnel Stack Split: /${sourceLp.slug} vs /${clonedLpSlug}`,
          scope,
          strategy: "thompson_bandit",
          niche: sourceLp.niche || "tech-ai",
          targetEntityType: isLpBandit ? "landing_page" : "cloaked_link",
          targetEntityId: isLpBandit ? sourceLp.id : sourceLink?.id || clonedLinkRow?.id,
          arms: [
            {
              label: `Control (/${sourceLp.slug})`,
              payload: {
                lpId: sourceLp.id,
                lpSlug: sourceLp.slug,
                linkId: sourceLink?.id || null,
                offerId: sourceLp.linkedOfferId || null,
              },
            },
            {
              label: `Clone (/${clonedLpSlug})`,
              payload: {
                lpId: clonedLpId,
                lpSlug: clonedLpSlug,
                linkId: clonedLinkRow?.id || null,
                offerId: sourceLp.linkedOfferId || null,
              },
            },
          ],
        },
        "user",
        actorUserId
      );

      db.update(landingPages)
        .set({ experimentId: experiment.id })
        .where(or(eq(landingPages.id, sourceLp.id), eq(landingPages.id, clonedLpId)))
        .run();

      if (clonedLinkRow) {
        db.update(cloakedLinks)
          .set({ experimentId: experiment.id })
          .where(eq(cloakedLinks.id, clonedLinkRow.id))
          .run();
      }
      if (sourceLink) {
        db.update(cloakedLinks)
          .set({ experimentId: experiment.id })
          .where(eq(cloakedLinks.id, sourceLink.id))
          .run();
      }
    }

    const freshSourceLp = db.select().from(landingPages).where(eq(landingPages.id, sourceLp.id)).get()!;
    const freshClonedLp = db.select().from(landingPages).where(eq(landingPages.id, clonedLpId)).get()!;
    const freshSourceLink = sourceLink
      ? db.select().from(cloakedLinks).where(eq(cloakedLinks.id, sourceLink.id)).get() ?? null
      : null;
    const freshClonedLink = clonedLinkRow
      ? db.select().from(cloakedLinks).where(eq(cloakedLinks.id, clonedLinkRow.id)).get() ?? null
      : null;

    writeAuditLog({
      actor: "user",
      action: "funnel_stack_cloned",
      entityType: "landing_page",
      entityId: clonedLpId,
      status: "executed",
      details: {
        sourceLandingPageId: sourceLp.id,
        clonedLpSlug,
        clonedGoSlug: freshClonedLink?.slug ?? null,
        experimentId: experiment?.id ?? null,
        userId: actorUserId ?? null,
      },
    });

    return {
      sourceLandingPage: toLandingPageRecord(freshSourceLp),
      clonedLandingPage: toLandingPageRecord(freshClonedLp),
      sourceCloakedLink: freshSourceLink ? toCloakedLinkRecord(freshSourceLink) : null,
      clonedCloakedLink: freshClonedLink ? toCloakedLinkRecord(freshClonedLink) : null,
      experiment,
    };
  })();

  return result;
}
