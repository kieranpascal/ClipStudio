import { desc, eq } from "drizzle-orm";
import type { AuditActor, PlatformExpansionPack } from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { db } from "../../db/client";
import { clips, cloakedLinks, landingPages } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { ALL_12_PLATFORMS } from "./platformCatalog";

export function expandTo12Platforms(
  input: {
    clipId?: string;
    title?: string;
    niche?: string;
    ctaSlug?: string;
    ctaType?: "go" | "lp";
    jurisdiction?: "UK" | "US" | "EU";
  },
  actor: AuditActor = "user",
  userId?: string
): {
  clipId: string | null;
  title: string;
  niche: string;
  ctaLink: string;
  disclosure: string;
  packs: PlatformExpansionPack[];
} {
  const clip = input.clipId
    ? db.select().from(clips).where(eq(clips.id, input.clipId)).get()
    : db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();

  const title = input.title?.trim() || clip?.title || "High-Retention Creator Breakdown";
  const niche = input.niche?.trim() || clip?.niche || "tech-ai";
  const slugFromDb =
    input.ctaSlug?.trim() ||
    (input.ctaType === "lp"
      ? db.select().from(landingPages).limit(1).get()?.slug
      : db.select().from(cloakedLinks).limit(1).get()?.slug) ||
    "creator-kit";

  const ctaLink = `/${input.ctaType === "lp" ? "lp" : "go"}/${slugFromDb}`;
  const disclosure =
    input.jurisdiction === "EU"
      ? "#ad · Werbehinweis / Affiliate"
      : input.jurisdiction === "US"
        ? "#ad #affiliate"
        : "#ad · Paid / Affiliate Partner";

  const compiled = compilePlaybookPrompt({ domain: "caption", niche });
  const topWinnerHint = compiled.provenWinners[0]?.ruleText || "Open with a 2.5s visual pattern interrupt.";
  const hookVariants = Array.isArray(clip?.hookVariantsJson)
    ? (clip!.hookVariantsJson as Array<{ bannerText?: string }>)
    : [];
  const primaryHook = hookVariants[0]?.bannerText || `STOP SCROLLING: ${title.slice(0, 44)}`;

  const cleanTag = `#${niche.replace(/[^a-z0-9]/gi, "") || "creator"}`;
  const packs: PlatformExpansionPack[] = ALL_12_PLATFORMS.map((spec) => {
    const baseTags = [cleanTag, "#clipstudio", "#workflow", "#shorts", "#creator", "#ai"];
    const hashtags = baseTags.slice(0, spec.maxHashtags);
    const trimmedTitle = title.slice(0, spec.maxTitleLen);

    let caption = `${trimmedTitle} — ${primaryHook}.`;
    if (spec.id === "X/Twitter") {
      caption = `${trimmedTitle}\n\nKey takeaway: ${topWinnerHint}\n\nFull breakdown + link in reply ↓ ${disclosure}`;
    } else if (spec.id === "LinkedIn") {
      caption = `${trimmedTitle}\n\nWhy this matters for ${niche} teams:\n• ${topWinnerHint}\n• Direct resource: ${ctaLink}\n\n${disclosure}`;
    } else if (spec.id === "Instagram Carousels") {
      caption = `Swipe through all slides & save for later.\n\n${trimmedTitle}\nResource: ${ctaLink}\n${disclosure}`;
    } else {
      caption = `${trimmedTitle} | ${ctaLink} ${disclosure}`;
    }

    return {
      platform: spec.id,
      aspectRatio: spec.aspectRatio,
      durationTarget: spec.durationTarget,
      title: trimmedTitle,
      hook: primaryHook,
      caption,
      hashtags,
      disclosure,
      ctaLink,
      complianceNote: `${spec.ctaPlacement} · ${spec.complianceTip}`,
    };
  });

  if (clip) {
    db.update(clips)
      .set({
        seoJson: {
          ...(clip.seoJson || {}),
          disclosure,
          expansion12Count: packs.length,
          expansion12UpdatedAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      })
      .where(eq(clips.id, clip.id))
      .run();
  }

  writeAuditLog({
    actor,
    action: "distribution_12_platform_expanded",
    entityType: "clip",
    entityId: clip?.id ?? "standalone",
    status: "executed",
    details: { platformCount: packs.length, ctaLink, disclosure, userId: userId ?? null },
  });

  return {
    clipId: clip?.id ?? null,
    title,
    niche,
    ctaLink,
    disclosure,
    packs,
  };
}
