import { z } from "zod";
import { playbookDomainSchema, playbookStatusSchema } from "../../../shared/schemas";
import { advanceMission, listMissions, startMission } from "../../modules/brain/missionEngine";
import { compilePlaybookPrompt } from "../promptCompiler";
import { runGroundedReflection } from "../reflection";
import {
  addPlaybookRule,
  deletePlaybookRule,
  demotePlaybookRule,
  listPlaybookRules,
  mergePlaybookRules,
  promotePlaybookRule,
  replacePlaybookRule,
} from "../selfMem";
import type { ToolDefinition } from "./types";

export const BRAIN_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  read_playbook_rules: {
    name: "read_playbook_rules",
    label: "Read SelfMem Playbook Rules",
    category: "system",
    description: "Inspect active SelfMem rules and preview the compiled prompt block for a domain/niche/platform.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      domain: playbookDomainSchema.optional().default("hook"),
      niche: z.string().trim().min(1).max(60).optional(),
      platform: z.string().trim().min(1).max(60).optional(),
      status: playbookStatusSchema.optional(),
    }),
    formatPreview: (args) =>
      `Read SelfMem Playbook & compile prompt block (${args.domain ?? "hook"} / ${args.niche || "all"}).`,
    execute: async (args) => {
      const rules = listPlaybookRules({
        domain: args.domain,
        niche: args.niche,
        platform: args.platform,
        status: args.status,
      });
      const compiled = compilePlaybookPrompt({
        domain: args.domain,
        niche: args.niche,
        platform: args.platform,
      });
      return {
        summary: `Read ${rules.length} Playbook rule(s); compiled ${compiled.provenWinners.length} proven winners & ${compiled.antiPatterns.length} anti-patterns.`,
        output: { rules: rules.slice(0, 12), compiled },
      };
    },
  },
  manage_playbook_rule: {
    name: "manage_playbook_rule",
    label: "Manage SelfMem Playbook Rule",
    category: "system",
    description: "Perform auditable SelfMem memory ops: add, promote, demote, replace, merge, or delete.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      operation: z.enum(["add", "promote", "demote", "retire", "replace", "merge", "delete"]),
      ruleId: z.string().trim().min(1).optional(),
      sourceRuleIds: z.array(z.string().trim().min(1)).optional(),
      domain: playbookDomainSchema.optional().default("hook"),
      niche: z.string().trim().min(1).max(60).optional(),
      platform: z.string().trim().min(1).max(60).optional(),
      ruleText: z.string().trim().min(4).max(600).optional(),
      rationale: z.string().trim().max(400).optional(),
    }),
    formatPreview: (args) =>
      `Run SelfMem "${args.operation}" on ${args.ruleId || args.domain || "playbook_rules"}.`,
    execute: async (args, ctx) => {
      if (args.operation === "add") {
        const created = addPlaybookRule(
          {
            domain: args.domain,
            niche: args.niche,
            platform: args.platform,
            ruleText: args.ruleText || "New Playbook rule hypothesis",
            rationale: args.rationale || "Created via Copilot SelfMem tool",
          },
          ctx.actor,
          ctx.userId
        );
        return { summary: `Added SelfMem rule ${created.id} (${created.status}).`, output: created };
      }
      if (args.operation === "promote" && args.ruleId) {
        const promoted = promotePlaybookRule(args.ruleId, { rationale: args.rationale }, ctx.actor, ctx.userId);
        if (!promoted) throw new Error(`Rule ${args.ruleId} not found.`);
        return { summary: `Promoted rule ${promoted.id} to ${promoted.status}.`, output: promoted };
      }
      if ((args.operation === "demote" || args.operation === "retire") && args.ruleId) {
        const demoted = demotePlaybookRule(
          args.ruleId,
          { retire: args.operation === "retire", rationale: args.rationale },
          ctx.actor,
          ctx.userId
        );
        if (!demoted) throw new Error(`Rule ${args.ruleId} not found.`);
        return { summary: `Updated rule ${demoted.id} to ${demoted.status}.`, output: demoted };
      }
      if (args.operation === "replace" && args.ruleId && args.ruleText) {
        const res = replacePlaybookRule(
          args.ruleId,
          { ruleText: args.ruleText, rationale: args.rationale },
          ctx.actor,
          ctx.userId
        );
        if (!res) throw new Error(`Rule ${args.ruleId} not found.`);
        return {
          summary: `Replaced rule ${res.previous.id} with ${res.replacement.id}.`,
          output: res,
        };
      }
      if (args.operation === "merge" && args.sourceRuleIds && args.ruleText) {
        const res = mergePlaybookRules(
          {
            sourceRuleIds: args.sourceRuleIds,
            mergedRuleText: args.ruleText,
            domain: args.domain,
            rationale: args.rationale,
          },
          ctx.actor,
          ctx.userId
        );
        if ("error" in res) throw new Error("At least 2 valid source rules required to merge.");
        return { summary: `Merged ${res.retiredIds.length} rules into ${res.merged.id}.`, output: res };
      }
      if (args.operation === "delete" && args.ruleId) {
        const ok = deletePlaybookRule(args.ruleId, ctx.actor, ctx.userId);
        if (!ok) throw new Error(`Rule ${args.ruleId} not found.`);
        return { summary: `Deleted Playbook rule ${args.ruleId}.`, output: { deletedId: args.ruleId } };
      }
      throw new Error("Missing required arguments for SelfMem operation.");
    },
  },
  run_grounded_reflection: {
    name: "run_grounded_reflection",
    label: "Run 2-Pass Grounded Reflection",
    category: "studio",
    description: "Critique and revise a hook, script, caption, or email draft against active SelfMem rules.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      domain: playbookDomainSchema.optional().default("hook"),
      niche: z.string().trim().min(1).max(60).optional(),
      platform: z.string().trim().min(1).max(60).optional(),
      topic: z.string().trim().min(2).max(240),
      draft: z.string().trim().min(3).max(4000).optional(),
      maxPasses: z.number().int().min(1).max(2).optional().default(2),
    }),
    formatPreview: (args) =>
      `Run up to ${args.maxPasses ?? 2}-pass Grounded Reflection on ${args.domain ?? "hook"} "${args.topic.slice(0, 60)}".`,
    execute: async (args) => {
      const trace = await runGroundedReflection({
        domain: args.domain,
        niche: args.niche,
        platform: args.platform,
        topic: args.topic,
        initialDraft: args.draft,
        maxPasses: args.maxPasses,
      });
      return {
        summary: `Completed ${trace.passesUsed}-pass Grounded Reflection (score ${trace.finalScore}/100, ${trace.rulesApplied.length} rules checked).`,
        output: trace,
      };
    },
  },
  launch_autonomous_mission: {
    name: "launch_autonomous_mission",
    label: "Launch 12-Stage Mission",
    category: "studio",
    description: "Start a real SQLite-backed 12-stage autonomous mission and execute initial AUTO stages.",
    gatePolicy: "AUTO",
    estCostUsd: 0.004,
    inputSchema: z.object({
      prompt: z.string().trim().min(3).max(500),
      nicheFocus: z.string().trim().min(1).max(60).optional().default("tech-ai"),
      autonomyMode: z.enum(["walkthrough", "approval-gates", "full-auto"]).optional().default("approval-gates"),
    }),
    formatPreview: (args) =>
      `Launch 12-stage "${args.autonomyMode ?? "approval-gates"}" mission for ${args.nicheFocus || "tech-ai"}.`,
    execute: async (args, ctx) => {
      const res = await startMission(
        {
          prompt: args.prompt,
          nicheFocus: args.nicheFocus,
          autonomyMode: args.autonomyMode,
          autoStart: true,
        },
        ctx.userId
      );
      return {
        summary: `Launched mission ${res.mission.id}: executed [${res.executedStages.join(", ")}]${res.pausedAtGate ? `; paused at ASK gate ${res.pausedAtGate.id}` : ""}.`,
        output: res,
      };
    },
  },
  advance_autonomous_mission: {
    name: "advance_autonomous_mission",
    label: "Advance 12-Stage Mission",
    category: "studio",
    description: "Advance an active 12-stage mission (pausing cleanly at any ASK-gated stage).",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      missionId: z.string().trim().min(1).optional(),
      mode: z.enum(["step", "until-gate"]).optional().default("until-gate"),
    }),
    formatPreview: (args) =>
      `Advance mission ${args.missionId || "(latest active)"} (${args.mode ?? "until-gate"}).`,
    execute: async (args, ctx) => {
      const targetId = args.missionId || listMissions(1)[0]?.id;
      if (!targetId) throw new Error("No active mission found to advance.");
      const res = await advanceMission(targetId, args.mode, { userId: ctx.userId });
      return {
        summary: `Mission ${res.mission.id} at stage ${res.mission.currentStageIndex}/12 (${res.mission.status}).`,
        output: res,
      };
    },
  },
};
