import type { DashboardLens, WorkspaceId } from "../../../shared/types";
import type { SelectedEntityContext } from "../../stores/uiStore";

export interface AdaptiveCopilotChip {
  label: string;
  prompt: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
}

export function getAdaptiveCopilotChips(
  workspace: WorkspaceId,
  lens: DashboardLens,
  entity: SelectedEntityContext | null,
  clipId: string | null
): AdaptiveCopilotChip[] {
  const targetClip = entity?.type === "clip" ? entity.id : clipId;

  if (workspace === "studio") {
    return [
      {
        label: "Grade Hook (AUTO)",
        prompt: `Grade the 0-3s hook and 3-pillar Clip Health for ${targetClip || "latest clip"}`,
        toolName: "grade_clip_hook",
        toolArgs: targetClip ? { clipId: targetClip } : {},
      },
      {
        label: "Compliance Guard (AUTO)",
        prompt: `Run Pre-Flight Compliance Guard on ${targetClip || "latest clip"}`,
        toolName: "run_compliance_preflight",
        toolArgs: targetClip ? { clipId: targetClip } : {},
      },
      {
        label: "Fork 3 Trial Hooks (AUTO)",
        prompt: `Generate 3 visually and audio-distinct Trial Reel hooks for ${targetClip || "latest clip"}`,
        toolName: "generate_trial_reel_hooks",
        toolArgs: targetClip ? { clipId: targetClip } : {},
      },
      ...(targetClip
        ? [
            {
              label: "Smart CTA Inject (AUTO)",
              prompt: `Auto-inject top EPC Smart CTA & ASIN/SKU tags into clip ${targetClip}`,
              toolName: "inject_smart_cta",
              toolArgs: { clipId: targetClip },
            },
          ]
        : []),
    ];
  }

  if (workspace === "affiliates") {
    return [
      {
        label: "Draft Bridge Page (AUTO)",
        prompt: "Draft a mobile-first /lp bridge page with Post-Opt-In slot in draft mode",
      },
      {
        label: "Draft Drip Sequence (AUTO)",
        prompt: "Draft a multi-step welcome email sequence with Day-0 Subject A/B variants",
      },
      {
        label: "Publish Live /lp (ASK)",
        prompt: "Publish the latest drafted /lp bridge page live",
      },
    ];
  }

  if (workspace === "experiments") {
    return [
      {
        label: "Check Ready Winners (AUTO)",
        prompt: "Check which active experiments cleared minSampleSize and >=90% confidence",
        toolName: "get_ready_experiment_winners",
        toolArgs: {},
      },
      {
        label: "Attribution Analytics (AUTO)",
        prompt: "Read 30-day live attribution Sankey and growth velocity analytics",
        toolName: "get_attribution_analytics",
        toolArgs: { mode: "live", days: 30, view: "all" },
      },
      {
        label: "Promote Winner (ASK)",
        prompt: "Review and promote the winning experiment arm to SelfMem Playbook",
      },
    ];
  }

  if (workspace === "research") {
    return [
      {
        label: "Scan Rival Gaps (AUTO)",
        prompt: "Scan competitor blindspots and library gaps in tech-ai",
      },
      {
        label: "Extract Format DNA (AUTO)",
        prompt: "Extract Format DNA beat cadence and hook architecture from the selected signal",
      },
      {
        label: "Launch 12-Stage Mission (AUTO)",
        prompt: "Launch a 12-stage tech-ai mission using the top research signal",
      },
    ];
  }

  if (workspace === "publish") {
    return [
      {
        label: "Pre-Flight Check (AUTO)",
        prompt: `Audit compliance pre-flight checks on ${targetClip || "latest clip"}`,
        toolName: "run_compliance_preflight",
        toolArgs: targetClip ? { clipId: targetClip } : {},
      },
      {
        label: "Publish Clip Live (ASK)",
        prompt: `Publish clip ${targetClip || "latest"} live`,
      },
      {
        label: "Send Broadcast (ASK)",
        prompt: "Send email broadcast to active subscribers",
      },
    ];
  }

  if (workspace === "brain") {
    return [
      {
        label: "Launch Mission (AUTO)",
        prompt: "Launch a 12-stage tech-ai mission with approval gates",
      },
      {
        label: "2-Pass Reflection (AUTO)",
        prompt: "Run 2-pass grounded reflection on our top hook rule",
      },
      {
        label: "Promote Winner (ASK)",
        prompt: "Promote an experiment winner into SelfMem proven_winner defaults",
      },
    ];
  }

  if (workspace === "media-lab") {
    return [
      {
        label: "Master Voiceover (AUTO)",
        prompt: `Generate mastered -14 LUFS broadcast voiceover for ${targetClip || "latest clip"}`,
      },
      {
        label: "Queue Local Render (AUTO)",
        prompt: `Queue local FFmpeg 9:16 MP4 render for ${targetClip || "latest clip"}`,
        toolName: "queue_ffmpeg_render",
        toolArgs: { ...(targetClip ? { clipId: targetClip } : {}), aspectRatio: "9:16" },
      },
      {
        label: "Generate Paid Media (ASK)",
        prompt: "Estimate cloud media cost and generate AI video B-roll",
      },
    ];
  }

  if (workspace === "system") {
    return [
      {
        label: "Create SQLite Snapshot (AUTO)",
        prompt: "Create an atomic local SQLite backup snapshot now",
        toolName: "create_backup_snapshot",
        toolArgs: { notes: "Copilot triggered snapshot" },
      },
      {
        label: "Check Ready Winners (AUTO)",
        prompt: "Check statistically ready split-test winners",
        toolName: "get_ready_experiment_winners",
        toolArgs: {},
      },
      {
        label: "Summarize Studio (AUTO)",
        prompt: "Summarize live studio dashboard metrics and health",
      },
    ];
  }

  // Dashboard (adapts to active lens)
  return [
    {
      label: `Summarize ${lens} (AUTO)`,
      prompt: `Summarize live dashboard metrics for the ${lens} lens`,
    },
    {
      label: "Check Ready Winners (AUTO)",
      prompt: "Check active experiments ready for SelfMem winner promotion",
      toolName: "get_ready_experiment_winners",
      toolArgs: {},
    },
    {
      label: "Launch Mission (AUTO)",
      prompt: "Launch a 12-stage tech-ai mission with approval gates",
    },
    {
      label: "Create Snapshot (AUTO)",
      prompt: "Create an atomic local SQLite backup snapshot",
      toolName: "create_backup_snapshot",
      toolArgs: {},
    },
  ];
}
