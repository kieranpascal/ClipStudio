import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  ApprovalGateRecord,
  MissionAdvanceResponse,
  MissionAutonomyMode,
  MissionPreset,
  MissionRecord,
  MissionStageGateMode,
  MissionStageId,
  MissionStageRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, missions } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { buildInitialStages, executeMissionStage } from "./missionStages";

export const MISSION_PRESETS: MissionPreset[] = [
  {
    id: "preset_tech_ai_launch",
    label: "Tech/AI Tool Breakdown (Approval Gates)",
    nicheFocus: "tech-ai",
    platform: "YouTube Shorts",
    prompt: "Create a 42-second high-retention AI workflow short linking to an evergreen recurring offer.",
    autonomyMode: "approval-gates",
  },
  {
    id: "preset_gaming_counter",
    label: "Gaming Outlier Counter-Clip (Approval Gates)",
    nicheFocus: "gaming",
    platform: "TikTok",
    prompt: "Rapidly counter a trending gaming meta shift with a 3-hook split-screen short.",
    autonomyMode: "approval-gates",
  },
  {
    id: "preset_finance_funnel",
    label: "Finance Funnel & Email Bridge (Walkthrough)",
    nicheFocus: "finance",
    platform: "Instagram Reels",
    prompt: "Build a compliant personal finance carousel-to-short funnel with #ad disclosure.",
    autonomyMode: "walkthrough",
  },
  {
    id: "preset_faceless_auto",
    label: "Faceless Doc Full-Auto Sprint (Full Auto)",
    nicheFocus: "faceless-doc",
    platform: "YouTube Shorts",
    prompt: "Research, script, localize, and schedule a faceless documentary short end-to-end.",
    autonomyMode: "full-auto",
  },
];

function mapMissionRow(row: typeof missions.$inferSelect): MissionRecord {
  return {
    id: row.id,
    prompt: row.prompt,
    nicheFocus: row.nicheFocus,
    autonomyMode: row.autonomyMode as MissionAutonomyMode,
    scheduleCadence: row.scheduleCadence,
    status: row.status as MissionRecord["status"],
    currentStageIndex: row.currentStageIndex,
    ideas: (row.ideasJson as MissionRecord["ideas"]) ?? null,
    selectedIdeaId: row.selectedIdeaId,
    activeClipId: row.activeClipId,
    stages: (row.stagesJson as MissionStageRecord[] | null) ?? null,
    learnedUpdates: row.learnedUpdatesJson ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapGateRow(row: typeof approvalGates.$inferSelect): ApprovalGateRecord {
  return {
    id: row.id,
    missionId: row.missionId,
    copilotThreadId: row.copilotThreadId,
    toolName: row.toolName,
    toolArgs: row.toolArgsJson ?? null,
    previewSummary: row.previewSummary,
    estCostUsd: row.estCostUsd,
    status: row.status as ApprovalGateRecord["status"],
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
  };
}

export function listMissions(limit = 25): MissionRecord[] {
  return db
    .select()
    .from(missions)
    .orderBy(desc(missions.updatedAt))
    .limit(limit)
    .all()
    .map(mapMissionRow);
}

export function getMissionById(id: string): MissionRecord | null {
  const row = db.select().from(missions).where(eq(missions.id, id)).get();
  return row ? mapMissionRow(row) : null;
}

export async function startMission(
  input: {
    prompt: string;
    nicheFocus?: string;
    platform?: string;
    autonomyMode?: MissionAutonomyMode;
    scheduleCadence?: string;
    autoStart?: boolean;
  },
  userId?: string
): Promise<MissionAdvanceResponse> {
  const id = `msn_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  const autonomyMode: MissionAutonomyMode = input.autonomyMode ?? "approval-gates";
  const stages = buildInitialStages(autonomyMode);

  db.insert(missions)
    .values({
      id,
      prompt: input.prompt,
      nicheFocus: input.nicheFocus ?? "tech-ai",
      autonomyMode,
      scheduleCadence: input.scheduleCadence ?? "manual",
      status: "active",
      currentStageIndex: 0,
      ideasJson: null,
      selectedIdeaId: null,
      activeClipId: null,
      stagesJson: stages,
      learnedUpdatesJson: [],
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor: "mission",
    action: "mission_started",
    entityType: "mission",
    entityId: id,
    status: "executed",
    details: {
      autonomyMode,
      nicheFocus: input.nicheFocus ?? "tech-ai",
      userId: userId ?? null,
    },
  });

  if (input.autoStart !== false) {
    return advanceMission(id, "until-gate", { userId });
  }

  return {
    mission: getMissionById(id)!,
    executedStages: [],
    pausedAtGate: null,
  };
}

export function updateMissionConfig(
  missionId: string,
  patch: {
    autonomyMode?: MissionAutonomyMode;
    scheduleCadence?: string | null;
    selectedIdeaId?: string;
    toggleGateStageId?: MissionStageId;
    stageGateMode?: MissionStageGateMode;
  },
  userId?: string
): MissionRecord | null {
  const mission = getMissionById(missionId);
  if (!mission) return null;

  let stages = [...(mission.stages || buildInitialStages(mission.autonomyMode))];
  const nextAutonomy = patch.autonomyMode ?? mission.autonomyMode;

  if (patch.autonomyMode && patch.autonomyMode !== mission.autonomyMode) {
    const template = buildInitialStages(patch.autonomyMode);
    stages = stages.map((st, idx) =>
      st.status === "completed" ? st : { ...st, gateMode: template[idx]?.gateMode ?? st.gateMode }
    );
  }

  if (patch.toggleGateStageId) {
    stages = stages.map((st) => {
      if (st.id !== patch.toggleGateStageId) return st;
      const nextGate: MissionStageGateMode =
        patch.stageGateMode ?? (st.gateMode === "ASK" ? "AUTO" : "ASK");
      return { ...st, gateMode: nextGate };
    });
  }

  const now = new Date().toISOString();
  db.update(missions)
    .set({
      autonomyMode: nextAutonomy,
      scheduleCadence:
        patch.scheduleCadence !== undefined ? patch.scheduleCadence : mission.scheduleCadence,
      selectedIdeaId: patch.selectedIdeaId ?? mission.selectedIdeaId,
      stagesJson: stages,
      updatedAt: now,
    })
    .where(eq(missions.id, missionId))
    .run();

  writeAuditLog({
    actor: "user",
    action: "mission_config_updated",
    entityType: "mission",
    entityId: missionId,
    status: "executed",
    details: { ...patch, userId: userId ?? null },
  });

  return getMissionById(missionId);
}

export async function advanceMission(
  missionId: string,
  mode: "step" | "until-gate" | "full-auto" = "step",
  opts?: { approvedGateId?: string; userId?: string }
): Promise<MissionAdvanceResponse> {
  let mission = getMissionById(missionId);
  if (!mission) {
    throw new Error(`Mission ${missionId} not found.`);
  }

  const stages = [...(mission.stages || buildInitialStages(mission.autonomyMode))];
  const executedStages: MissionStageId[] = [];
  let pausedAtGate: ApprovalGateRecord | null = null;
  let approvedUsed = false;

  while (true) {
    const nextIdx = stages.findIndex((s) => s.status !== "completed" && s.status !== "skipped");
    if (nextIdx === -1) {
      db.update(missions)
        .set({
          status: "completed",
          currentStageIndex: stages.length,
          stagesJson: stages,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(missions.id, missionId))
        .run();
      break;
    }

    const stage = stages[nextIdx];
    const hasValidApproval =
      Boolean(opts?.approvedGateId) &&
      !approvedUsed &&
      stage.approvalGateId === opts?.approvedGateId;

    // Hard server-side ASK gate check: never bypass ASK without a matching approvedGateId.
    if (stage.gateMode === "ASK" && !hasValidApproval) {
      const existingGate = stage.approvalGateId
        ? db.select().from(approvalGates).where(eq(approvalGates.id, stage.approvalGateId)).get()
        : null;

      if (existingGate && existingGate.status === "pending") {
        pausedAtGate = mapGateRow(existingGate);
      } else {
        const now = new Date().toISOString();
        const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
        const previewSummary = `Mission Stage ${nextIdx + 1}/12 (${stage.label}): ${stage.description}`;

        db.insert(approvalGates)
          .values({
            id: gateId,
            missionId: mission.id,
            copilotThreadId: null,
            toolName: `mission_stage_${stage.id}`,
            toolArgsJson: {
              missionId: mission.id,
              stageId: stage.id,
              stageIndex: nextIdx,
              selectedIdeaId: mission.selectedIdeaId,
            },
            previewSummary,
            estCostUsd: 0,
            status: "pending",
            resolvedAt: null,
            createdAt: now,
          })
          .run();

        pausedAtGate = mapGateRow(
          db.select().from(approvalGates).where(eq(approvalGates.id, gateId)).get()!
        );

        stages[nextIdx] = {
          ...stage,
          status: "awaiting_approval",
          approvalGateId: gateId,
        };

        db.update(missions)
          .set({
            status: "awaiting_approval",
            currentStageIndex: nextIdx,
            stagesJson: stages,
            updatedAt: now,
          })
          .where(eq(missions.id, mission.id))
          .run();

        writeAuditLog({
          actor: "mission",
          action: "mission_gate_paused",
          entityType: "approval_gate",
          entityId: gateId,
          status: "awaiting_approval",
          details: {
            missionId: mission.id,
            stageId: stage.id,
            stageIndex: nextIdx,
            userId: opts?.userId ?? null,
          },
        });
      }
      break;
    }

    if (hasValidApproval) approvedUsed = true;

    const outcome = await executeMissionStage(stage, mission, "mission");
    const completedAt = new Date().toISOString();

    stages[nextIdx] = {
      ...stage,
      status: "completed",
      summary: outcome.summary,
      mutatedEntities: outcome.mutatedEntities,
      reflectionTrace: outcome.reflectionTrace ?? null,
      completedAt,
    };

    const nextLearned = outcome.learnedUpdate
      ? [...(mission.learnedUpdates || []), outcome.learnedUpdate]
      : mission.learnedUpdates || [];

    const allDone = nextIdx === stages.length - 1;
    db.update(missions)
      .set({
        status: allDone ? "completed" : "active",
        currentStageIndex: nextIdx + 1,
        ideasJson: outcome.ideas ?? mission.ideas,
        selectedIdeaId: outcome.selectedIdeaId ?? mission.selectedIdeaId,
        activeClipId: outcome.activeClipId ?? mission.activeClipId,
        stagesJson: stages,
        learnedUpdatesJson: nextLearned,
        updatedAt: completedAt,
      })
      .where(eq(missions.id, mission.id))
      .run();

    writeAuditLog({
      actor: "mission",
      action: "mission_stage_completed",
      entityType: "mission",
      entityId: mission.id,
      status: "executed",
      details: {
        stageId: stage.id,
        stageIndex: nextIdx,
        summary: outcome.summary,
        mutatedEntities: outcome.mutatedEntities,
        approvedGateId: hasValidApproval ? opts?.approvedGateId : null,
      },
    });

    executedStages.push(stage.id);
    mission = getMissionById(mission.id)!;

    if (allDone || mode === "step") {
      break;
    }
  }

  return {
    mission: getMissionById(missionId)!,
    executedStages,
    pausedAtGate,
  };
}

export function markMissionGateRejected(
  missionId: string,
  gateId: string,
  note?: string
): void {
  const mission = getMissionById(missionId);
  if (!mission || !mission.stages) return;
  const stages = mission.stages.map((st) =>
    st.approvalGateId === gateId
      ? {
          ...st,
          status: "failed" as const,
          summary: note ? `Rejected: ${note}` : "Rejected by operator at ASK gate.",
        }
      : st
  );
  db.update(missions)
    .set({
      status: "paused",
      stagesJson: stages,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(missions.id, missionId))
    .run();
}
