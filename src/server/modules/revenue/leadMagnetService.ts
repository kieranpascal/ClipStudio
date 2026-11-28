import crypto from "node:crypto";
import { desc, eq, or, sql } from "drizzle-orm";
import type {
  AuditActor,
  LeadMagnetFormat,
  LeadMagnetRecord,
  LeadMagnetSection,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clips,
  cloakedLinks,
  landingPages,
  leadMagnets,
} from "../../db/schema";
import { assertStrictPublicDestinationUrl, normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";

export { renderLeadMagnetHtml, renderLeadMagnetMarkdown } from "./leadMagnetHtml";

function mapMagnetRow(row: typeof leadMagnets.$inferSelect): LeadMagnetRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    title: row.title,
    format: row.format as LeadMagnetFormat,
    niche: row.niche,
    linkedOfferId: row.linkedOfferId,
    linkedClipId: row.linkedClipId,
    summary: row.summary,
    sections: Array.isArray(row.sectionsJson) ? row.sectionsJson : [],
    ctaHeadline: row.ctaHeadline,
    ctaUrl: row.ctaUrl,
    disclosureText: row.disclosureText,
    viewsCount: row.viewsCount,
    experimentId: row.experimentId ?? null,
    headlineVariantB: row.headlineVariantB ?? null,
    ctaVariantB: row.ctaVariantB ?? null,
    ctaClicksCount: row.ctaClicksCount ?? 0,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listLeadMagnets(): LeadMagnetRecord[] {
  return db
    .select()
    .from(leadMagnets)
    .orderBy(desc(leadMagnets.createdAt))
    .all()
    .map(mapMagnetRow);
}

export function findLeadMagnetBySlug(rawSlug: string): LeadMagnetRecord | null {
  const clean = normalizeSlug(rawSlug);
  if (!clean) return null;
  const row = db
    .select()
    .from(leadMagnets)
    .where(or(eq(leadMagnets.slug, clean), eq(leadMagnets.slug, `/${clean}`)))
    .get();
  return row ? mapMagnetRow(row) : null;
}

export function recordLeadMagnetView(id: string): void {
  db.update(leadMagnets)
    .set({ viewsCount: sql`${leadMagnets.viewsCount} + 1` })
    .where(eq(leadMagnets.id, id))
    .run();
}

export function deleteLeadMagnet(id: string, actorUserId?: string): boolean {
  const res = db.delete(leadMagnets).where(eq(leadMagnets.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "lead_magnet_deleted",
      entityType: "lead_magnet",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}

function buildUniqueMagnetSlug(baseTitle: string, explicitSlug?: string): string {
  const base = normalizeSlug(explicitSlug || baseTitle).slice(0, 48) || `kit-${Date.now().toString(36)}`;
  if (!findLeadMagnetBySlug(base)) return base;
  for (let i = 2; i <= 50; i++) {
    const candidate = `${base}-v${i}`;
    if (!findLeadMagnetBySlug(candidate)) return candidate;
  }
  return `${base}-${crypto.randomBytes(2).toString("hex")}`;
}

function buildFallbackSections(
  format: LeadMagnetFormat,
  partnerName: string,
  offerHook: string,
  niche: string
): LeadMagnetSection[] {
  if (format === "blueprint_7d") {
    return [
      {
        heading: "Days 1–2 · Retention Foundation & Hook Audit",
        bullets: [
          `Audit your top 3 ${niche} openings and replace slow intros with a 0–3s visual proof frame.`,
          `Benchmark ${partnerName} workflow against your current manual bottleneck.`,
        ],
      },
      {
        heading: "Days 3–4 · Funnel & Comment-to-DM Wiring",
        bullets: [
          `Pair mid-clip soft CTA at 60% duration with keyword trigger + /lm resource.`,
          `Verify #ad / affiliate disclosure appears in both overlay and pinned comment.`,
        ],
      },
      {
        heading: "Days 5–7 · Split-Test & Scale Winners",
        bullets: [
          `Fork 3 visually distinct Trial Reel hooks and route /go traffic through Thompson Sampling.`,
          `Promote winning hook & offer pairing (${offerHook}) into SelfMem Playbook.`,
        ],
      },
    ];
  }
  if (format === "checklist") {
    return [
      {
        heading: "Pre-Production Revenue Alignment",
        bullets: [
          `Confirm offer EPC & LTV baseline for ${partnerName} before scripting.`,
          `Match 1 primary buyer objection with a 5-second visual demonstration.`,
        ],
      },
      {
        heading: "Cut Studio & Compliance Gate",
        bullets: [
          `Pass 3-pillar Clip Health (>= 75) and UK ASA / US FTC #ad upfront disclosure.`,
          `Export with -14 LUFS loudness normalization and platform uniqueness crop.`,
        ],
      },
      {
        heading: "Conversion Capture & Follow-Up",
        bullets: [
          `Attach /lm cheat sheet to /lp bridge page and queue Day-0 sandbox drip email.`,
          `Configure /go fallback URL so zero clicks ever hit an expired offer.`,
        ],
      },
    ];
  }
  return [
    {
      heading: "Core Revenue Lever",
      bullets: [
        `${partnerName}: ${offerHook}`,
        `Focus on buyer-intent hooks ("how much", "which tool", "exact stack") instead of empty views.`,
      ],
    },
    {
      heading: "3-Second Hook Formula",
      bullets: [
        `Frame 0.0s: Show the concrete result first, then explain the 3-step setup.`,
        `Insert Mid-Clip Soft CTA at 58%–68% completion before the final payoff.`,
      ],
    },
    {
      heading: "Quick-Start Action Stack",
      bullets: [
        `Save this ${niche} cheat sheet, test 1 workflow today, and track EPC in ClipStudio.`,
        `Always keep FTC/ASA #ad disclosure visible above the fold.`,
      ],
    },
  ];
}

export async function generateLeadMagnet(
  input: {
    title?: string;
    format?: LeadMagnetFormat;
    niche?: string;
    linkedOfferId?: string | null;
    linkedClipId?: string | null;
    attachToLandingPageId?: string | null;
    slug?: string;
    ctaUrl?: string | null;
    headlineVariantB?: string | null;
    ctaVariantB?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{ magnet: LeadMagnetRecord; attachedLandingPageSlug: string | null; provider: string }> {
  const offer = input.linkedOfferId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, input.linkedOfferId)).get()
    : null;
  const clip = input.linkedClipId
    ? db.select().from(clips).where(eq(clips.id, input.linkedClipId)).get()
    : null;
  const linkedGo = offer
    ? db.select().from(cloakedLinks).where(eq(cloakedLinks.defaultOfferId, offer.id)).get()
    : null;

  const format: LeadMagnetFormat = input.format ?? "cheat_sheet";
  const niche = input.niche?.trim() || offer?.niche || clip?.niche || "tech-ai";
  const partnerName = offer?.partnerName || "Creator Growth Stack";
  const offerHook = offer?.offerHook || "Automate retention, funnels, and recurring conversions";

  const formatLabel =
    format === "blueprint_7d"
      ? "7-Day Blueprint"
      : format === "checklist"
        ? "Execution Checklist"
        : "Quick-Start Cheat Sheet";

  const title =
    input.title?.trim() || `${partnerName} — ${formatLabel}`;
  const slug = buildUniqueMagnetSlug(title, input.slug);

  let ctaUrl: string | null = null;
  if (input.ctaUrl) {
    ctaUrl = assertStrictPublicDestinationUrl(input.ctaUrl, "Lead Magnet CTA URL");
  } else if (linkedGo) {
    ctaUrl = `/go/${normalizeSlug(linkedGo.slug)}`;
  } else if (offer?.destinationUrl) {
    ctaUrl = offer.destinationUrl;
  }

  const compiled = compilePlaybookPrompt({ domain: "landing_page", niche });
  const fallbackSummary = `Actionable ${niche} ${formatLabel.toLowerCase()} built around ${partnerName} (${offerHook}).`;
  const fallbackSections = buildFallbackSections(format, partnerName, offerHook, niche);

  const ai = await generateCopilotCompletion({
    systemPrompt: `Generate a concise, high-utility ${formatLabel} for creators in "${niche}" centered on "${partnerName}". Return ONLY JSON { "summary": string, "sections": [{ "heading": string, "bullets": string[] }], "ctaHeadline": string }.\n${compiled.compiledText}`,
    userPrompt: `Title: ${title}\nOffer Hook: ${offerHook}\nClip Context: ${clip?.title || "General funnel"}`,
    fallbackText: JSON.stringify({
      summary: fallbackSummary,
      sections: fallbackSections,
      ctaHeadline: `Start with ${partnerName} (${offerHook})`,
    }),
  });

  let summary = fallbackSummary;
  let sections = fallbackSections;
  let ctaHeadline = `Unlock ${partnerName}: ${offerHook}`;

  const match = ai.text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as {
        summary?: string;
        sections?: Array<{ heading?: string; bullets?: string[] }>;
        ctaHeadline?: string;
      };
      if (typeof parsed.summary === "string" && parsed.summary.trim()) {
        summary = parsed.summary.trim().slice(0, 600);
      }
      if (Array.isArray(parsed.sections) && parsed.sections.length >= 2) {
        const cleaned = parsed.sections
          .filter((s) => typeof s.heading === "string" && Array.isArray(s.bullets))
          .slice(0, 6)
          .map((s) => ({
            heading: String(s.heading).trim().slice(0, 140),
            bullets: (s.bullets || [])
              .map((b) => String(b).trim())
              .filter(Boolean)
              .slice(0, 6),
          }))
          .filter((s) => s.heading && s.bullets.length > 0);
        if (cleaned.length >= 2) sections = cleaned;
      }
      if (typeof parsed.ctaHeadline === "string" && parsed.ctaHeadline.trim()) {
        ctaHeadline = parsed.ctaHeadline.trim().slice(0, 180);
      }
    } catch {
      // keep fallback
    }
  }

  const now = new Date().toISOString();
  const id = `lm_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(leadMagnets)
    .values({
      id,
      slug,
      title,
      format,
      niche,
      linkedOfferId: offer?.id ?? input.linkedOfferId ?? null,
      linkedClipId: clip?.id ?? input.linkedClipId ?? null,
      summary,
      sectionsJson: sections,
      ctaHeadline,
      ctaUrl,
      disclosureText:
        "We may earn a partner commission if you sign up via links in this resource (#ad).",
      viewsCount: 0,
      headlineVariantB: input.headlineVariantB?.trim() || null,
      ctaVariantB: input.ctaVariantB?.trim() || null,
      ctaClicksCount: 0,
      active: true,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  let attachedLandingPageSlug: string | null = null;
  if (input.attachToLandingPageId) {
    const lp = db
      .select()
      .from(landingPages)
      .where(eq(landingPages.id, input.attachToLandingPageId))
      .get();
    if (lp) {
      db.update(landingPages)
        .set({
          leadMagnetTitle: title,
          leadMagnetUrl: `/lm/${slug}`,
        })
        .where(eq(landingPages.id, lp.id))
        .run();
      attachedLandingPageSlug = normalizeSlug(lp.slug);
    }
  }

  writeAuditLog({
    actor,
    action: "lead_magnet_generated",
    entityType: "lead_magnet",
    entityId: id,
    status: "executed",
    details: { slug, format, niche, attachedLandingPageSlug, userId: userId ?? null },
  });

  return {
    magnet: mapMagnetRow(db.select().from(leadMagnets).where(eq(leadMagnets.id, id)).get()!),
    attachedLandingPageSlug,
    provider: ai.provider,
  };
}
