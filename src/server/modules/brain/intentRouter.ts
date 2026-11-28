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

  if (/\b(promote)\b.*\b(winner|experiment|arm)\b/.test(lower)) {
    return {
      toolName: "promote_experiment_winner",
      args: {
        ...(screenContext.selectedEntityType === "experiment" && screenContext.selectedEntityId
          ? { experimentId: screenContext.selectedEntityId }
          : {}),
      },
    };
  }

  if (/\b(rebalance|thompson|bandit weights)\b/.test(lower)) {
    return {
      toolName: "rebalance_bandit_weights",
      args: {
        experimentId:
          screenContext.selectedEntityType === "experiment" && screenContext.selectedEntityId
            ? screenContext.selectedEntityId
            : "demo_exp_01",
      },
    };
  }

  if (/\b(sankey|velocity|heatmap|sponsor health|attribution analytics)\b/.test(lower)) {
    const view = lower.includes("sankey")
      ? "sankey"
      : lower.includes("velocity")
        ? "velocity"
        : lower.includes("heatmap")
          ? "heatmap"
          : lower.includes("sponsor")
            ? "sponsor_health"
            : "all";
    return {
      toolName: "get_attribution_analytics",
      args: {
        mode: lower.includes("forecast") ? "forecast" : "live",
        view,
      },
    };
  }

  if (/\b(bounty|clipping pool|whop|content rewards)\b/.test(lower)) {
    return {
      toolName: "create_clipping_bounty",
      args: {
        brandName: screenContext.selectedEntityLabel || "Creator Bounty Pool",
        platform: "TikTok",
        cpmRateUsd: 1.8,
        totalBudgetUsd: 5000,
        maxPayoutPerClipUsd: 500,
        status: "paused",
      },
    };
  }

  if (/\b(coupon|promo code|redeem)\b/.test(lower)) {
    return {
      toolName: "log_coupon_conversion",
      args: {
        offerId: screenContext.selectedEntityId || "demo_offer_rec_01",
        couponCode: "CREATOR20",
        amountUsd: 29,
      },
    };
  }

  if (/\b(sponsor deal|sponsorship|media kit)\b/.test(lower)) {
    return {
      toolName: "create_sponsor_deal",
      args: {
        brand: screenContext.selectedEntityLabel || "Prospective Brand Partner",
        status: "prospect",
        estMonthlyUsd: 1800,
      },
    };
  }

  if (/\b(affiliate|recurring offer|amazon asin|tiktok shop)\b/.test(lower)) {
    return {
      toolName: "create_affiliate_offer",
      args: {
        partnerName: screenContext.selectedEntityLabel || "Creator Partner Offer",
        track: "evergreen_recurring",
        payoutModel: "monthly_recurring",
        offerHook: "25% recurring creator discount",
        destinationUrl: "https://example.com/partner",
        status: "testing",
      },
    };
  }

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

  if (/\b(bake)\b.*\b(rule|playbook|default|strategy)\b/.test(lower)) {
    return {
      toolName: "bake_strategy_rule_into_defaults",
      args: {
        domain: "hook",
        ruleText: message.slice(0, 180),
        rationale: "Promoted via Copilot command",
      },
    };
  }

  if (/\b(launch|start)\b.*\b(mission|12-stage)\b/.test(lower)) {
    return {
      toolName: "launch_autonomous_mission",
      args: {
        prompt: message.slice(0, 240),
        nicheFocus: "tech-ai",
        autonomyMode: lower.includes("full") ? "full-auto" : "approval-gates",
      },
    };
  }

  if (/\b(advance|next stage|resume)\b.*\b(mission)\b/.test(lower)) {
    return {
      toolName: "advance_autonomous_mission",
      args: { mode: "until-gate" },
    };
  }

  if (/\b(reflect|critique|2-pass)\b/.test(lower)) {
    return {
      toolName: "run_grounded_reflection",
      args: {
        domain: lower.includes("email") ? "email_subject" : lower.includes("caption") ? "caption" : "hook",
        topic: screenContext.selectedEntityLabel || message.slice(0, 140),
        maxPasses: 2,
      },
    };
  }

  if (/\b(playbook|selfmem|prompt preview|rules)\b/.test(lower)) {
    if (/\b(add|create|promote|demote|retire|delete)\b/.test(lower)) {
      const op = lower.includes("promote")
        ? "promote"
        : lower.includes("retire")
          ? "retire"
          : lower.includes("demote")
            ? "demote"
            : "add";
      return {
        toolName: "manage_playbook_rule",
        args: {
          operation: op,
          domain: "hook",
          ruleText: message.slice(0, 200),
        },
      };
    }
    return {
      toolName: "read_playbook_rules",
      args: { domain: "hook" },
    };
  }

  if (/\b(format dna|recreate from link|extract dna|clone format)\b/.test(lower)) {
    const urlMatch = message.match(/https?:\/\/\S+/i);
    return {
      toolName: "extract_format_dna",
      args: {
        ...(urlMatch ? { sourceUrl: urlMatch[0] } : { notes: message.slice(0, 320) }),
        niche: "tech-ai",
      },
    };
  }

  if (/\b(buying intent|buying-intent|comment sentiment|analyze comments)\b/.test(lower)) {
    return {
      toolName: "analyze_buying_intent_comments",
      args: {
        niche: "tech-ai",
        topicQuery: message.slice(0, 140),
      },
    };
  }

  if (/\b(deep research|deep scan|research signals|find outliers)\b/.test(lower)) {
    return {
      toolName: "run_deep_research",
      args: {
        query: message.slice(0, 180),
        niche: "tech-ai",
      },
    };
  }

  if (/\b(create clip from signal|counter clip|counter-clip|spin up clip)\b/.test(lower)) {
    return {
      toolName: "create_clip_from_signal",
      args: {
        ...(screenContext.selectedEntityType === "signal" && screenContext.selectedEntityId
          ? { signalId: screenContext.selectedEntityId }
          : { rivalTitle: screenContext.selectedEntityLabel || message.slice(0, 140) }),
      },
    };
  }

  if (/\b(run crawler|crawl feeds|knowledge crawl)\b/.test(lower)) {
    return {
      toolName: "run_crawler_feed",
      args: {},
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

  if (/\b(trial reel|3-hook|3 hook|trial hooks)\b/.test(lower)) {
    return {
      toolName: "generate_trial_reel_hooks",
      args: { ...(targetClipId ? { clipId: targetClipId } : {}) },
    };
  }

  if (/\b(grade hook|hook grade|hook score|retention grade)\b/.test(lower)) {
    return {
      toolName: "grade_clip_hook",
      args: { ...(targetClipId ? { clipId: targetClipId } : {}) },
    };
  }

  if (/\b(compliance|pre-flight|preflight|content id|asa|ftc)\b/.test(lower)) {
    return {
      toolName: "run_compliance_preflight",
      args: { ...(targetClipId ? { clipId: targetClipId } : {}) },
    };
  }

  if (/\b(carousel|slideshow|4:5)\b/.test(lower)) {
    return {
      toolName: "generate_carousel_slides",
      args: {
        topic: screenContext.selectedEntityLabel || message.slice(0, 140),
        niche: "tech-ai",
      },
    };
  }

  if (/\b(render mp4|ffmpeg render|export mp4|queue render)\b/.test(lower)) {
    return {
      toolName: "queue_ffmpeg_render",
      args: {
        ...(targetClipId ? { clipId: targetClipId } : {}),
        aspectRatio: lower.includes("16:9") ? "16:9" : "9:16",
        cloudPaid: lower.includes("cloud"),
      },
    };
  }

  if (/\b(long-form|long form|graduate|10m)\b/.test(lower)) {
    return {
      toolName: "graduate_to_long_form",
      args: { ...(targetClipId ? { clipId: targetClipId } : {}), targetDurationMin: 12 },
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
