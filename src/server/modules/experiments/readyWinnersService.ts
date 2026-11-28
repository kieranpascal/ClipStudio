import type { ReadyExperimentWinnerItem, ReadyWinnersResponse } from "../../../shared/types";
import { listExperiments } from "./service";

export function getReadyExperimentWinners(): ReadyWinnersResponse {
  const running = listExperiments({ status: "running" });
  const readyWinners: ReadyExperimentWinnerItem[] = [];

  for (const exp of running) {
    if (exp.totalExposures < exp.minSampleSize) continue;
    const leader =
      exp.arms.find((a) => a.id === exp.leadingArmId) ||
      exp.arms[0];
    if (!leader) continue;

    const confidencePct = exp.confidencePct ?? 0;
    const meetsThreshold = confidencePct >= 90 || leader.winProbabilityPct >= 90;
    if (!meetsThreshold) continue;

    readyWinners.push({
      experimentId: exp.id,
      name: exp.name,
      stage: exp.stage,
      scope: exp.scope,
      niche: exp.niche,
      strategy: exp.strategy,
      leadingArmId: leader.id,
      leadingArmLabel: leader.label,
      confidencePct,
      winProbabilityPct: leader.winProbabilityPct,
      liftPct: leader.liftPct,
      totalExposures: exp.totalExposures,
      minSampleSize: exp.minSampleSize,
    });
  }

  return {
    readyWinners,
    count: readyWinners.length,
  };
}
