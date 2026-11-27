import { desc } from "drizzle-orm";
import type { ScreenContext } from "../../../shared/types";
import { getToolDefinition } from "../../ai/toolRegistry";
import { db } from "../../db/client";
import { clips, landingPages } from "../../db/schema";

export function resolveIntentTool(
  message: string,
  screenContext: ScreenContext,
  requestedTool?: { name: string; args: Record<string, unknown> }
): { toolName: string; args: Record<string, unknown> } {
  if (requestedTool && getToolDefinition(requestedTool.name)) {
    return { toolName: requestedTool.name, args: requestedTool.args || {} };
  }

  const lower = message.toLowerCase();
  const latestClip = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
  const latestLp = db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).limit(1).get();
  const targetClipId =
    screenContext.selectedEntityType === "clip" && screenContext.selectedEntityId
      ? screenContext.selectedEntityId
      : latestClip?.id;

  if (/\b(publish|go live|schedule clip|post clip)\b/.test(lower)) {
    return {
      toolName: "publish_clip_live",
      args: {
        ...(targetClipId ? { clipId: targetClipId } : {}),
        publishStatus: lower.includes("schedule") ? "scheduled" : "published",
      },
    };
  }

  if (/\b(send|broadcast)\b.*\b(email|newsletter|campaign)\b|\bemail broadcast\b/.test(lower)) {
    return {
      toolName: "send_email_broadcast",
      args: {
        subject: message.slice(0, 90) || "Weekly Creator Studio Dispatch",
        audienceTag: "all_active",
        sandboxMode: true,
      },
    };
  }

  if (/\b(push|update|edit)\b.*\b(landing|lp|funnel|cloaked|link)\b/.test(lower)) {
    return {
      toolName: "push_live_funnel_or_link_change",
      args: {
        targetType: lower.includes("link") || lower.includes("/go") ? "cloaked_link" : "landing_page",
        ...(latestLp ? { targetId: latestLp.id } : {}),
        headline: latestLp?.headline || "Updated Creator Bridge Offer",
      },
    };
  }

  if (/\b(paid|cloud)\b.*\b(video|image|music|media|lyria|veo)\b|\bgenerate (video|music)\b/.test(lower)) {
    const mediaType = lower.includes("music") ? "music" : lower.includes("image") ? "image" : "video";
    return {
      toolName: "run_paid_cloud_media_generation",
      args: {
        mediaType,
        prompt: message.slice(0, 240),
        ...(targetClipId ? { clipId: targetClipId } : {}),
      },
    };
  }

  if (/\b(bake|promote)\b.*\b(rule|playbook|default|strategy)\b/.test(lower)) {
    return {
      toolName: "bake_strategy_rule_into_defaults",
      args: {
        domain: "hook",
        ruleText: message.slice(0, 180),
        rationale: "Promoted via Copilot command",
      },
    };
  }

  if (/\b(backup|snapshot)\b/.test(lower)) {
    return {
      toolName: "create_local_backup_snapshot",
      args: { notes: `Triggered from ${screenContext.workspace}` },
    };
  }

  if (/\b(email|drip|sequence)\b/.test(lower)) {
    return {
      toolName: "draft_email_copy",
      args: { niche: "tech-ai", goal: message.slice(0, 140) },
    };
  }

  if (/\b(caption|seo|hashtag|disclosure|ftc|asa)\b/.test(lower)) {
    return {
      toolName: "draft_captions_and_seo",
      args: {
        ...(targetClipId ? { clipId: targetClipId } : {}),
        disclosureCountry: lower.includes("uk") ? "UK" : "US",
      },
    };
  }

  if (/\b(hook|script|outline|story)\b/.test(lower)) {
    return {
      toolName: "draft_hooks_and_scripts",
      args: {
        ...(targetClipId ? { clipId: targetClipId } : {}),
        topic: screenContext.selectedEntityLabel || message.slice(0, 120),
      },
    };
  }

  if (/\b(dashboard|summary|kpi|pulse|revenue|mrr|status)\b/.test(lower)) {
    return {
      toolName: "run_dashboard_summary",
      args: { mode: lower.includes("forecast") ? "forecast" : "live" },
    };
  }

  return {
    toolName: "inspect_workspace_entities",
    args: {
      entityType:
        screenContext.workspace === "affiliates"
          ? "offer"
          : screenContext.workspace === "experiments"
            ? "experiment"
            : screenContext.workspace === "research"
              ? "signal"
              : "clip",
      ...(screenContext.selectedEntityId ? { entityId: screenContext.selectedEntityId } : {}),
      limit: 6,
    },
  };
}
