import { BrainCircuit, Loader2, PackagePlus, RefreshCw } from "lucide-react";
import {
  useCausalCreditQuery,
  useInstallPlaybookPackMutation,
  usePlaybookPacksQuery,
  useSyncCausalCreditMutation,
} from "../../api/apexIntel";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const VERDICT_BADGE: Record<string, string> = {
  true_driver: "bg-emerald-500/15 text-emerald-700 dark:text-[#10B981]",
  confounded_noise: "bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]",
  negative_drag: "bg-[#E1392B]/15 text-[#E1392B]",
  neutral: "bg-slate-500/15 text-slate-500",
};

export function CausalPlaybookPacksCard() {
  const { pushToast } = useUiStore();
  const packsQuery = usePlaybookPacksQuery();
  const installPackMut = useInstallPlaybookPackMutation();
  const causalQuery = useCausalCreditQuery();
  const syncMut = useSyncCausalCreditMutation();

  const packs = packsQuery.data?.packs || [];
  const causal = causalQuery.data;

  return (
    <div className="space-y-4">
      {/* 1-Click Business-Model Playbook Packs */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="action"
          title="1-Click Business-Model Playbook Packs"
          detail="Idempotent domain hypotheses inserted into SelfMem playbook_rules with audit logs"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="font-mono text-[10px] font-bold text-[#E1392B]">
                  {pack.ruleCount} STARTER RULES
                </div>
                <div className="font-display font-bold">{pack.name}</div>
                <p className="text-[11px] text-slate-500">{pack.description}</p>
              </div>
              <button
                type="button"
                disabled={installPackMut.isPending}
                onClick={async () => {
                  const res = await installPackMut.mutateAsync(pack.id);
                  pushToast({
                    title: `Installed ${res.packName}`,
                    detail: `${res.insertedRules.length} added · ${res.skippedExistingCount} already present`,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-2.5 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B0E14] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>Install {pack.name.split(" ")[0]} Pack</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Causal Rule Credit Assignment */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Causal Rule Credit Assignment (Shapley Marginal Lift)"
          detail={
            causal
              ? `${causal.rulesEvaluated} rules evaluated across ${causal.clipsAnalyzed} clips & ${causal.realAttributionEventsCount} SQLite events`
              : "Computing causal marginal lift..."
          }
          rightSlot={
            <button
              type="button"
              disabled={syncMut.isPending}
              onClick={async () => {
                const res = await syncMut.mutateAsync(undefined);
                pushToast({
                  title: "Synced Causal Confidence to Playbook",
                  detail: `Updated ${res.updatedRules.length} rule(s) with Shapley marginal lift`,
                  tone: "emerald",
                });
              }}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {syncMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Sync Confidence to Playbook</span>
            </button>
          }
        />

        {causal && causal.items.length > 0 ? (
          <div className="space-y-1.5 text-xs">
            {causal.items.slice(0, 6).map((item) => (
              <div
                key={item.ruleId}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <BrainCircuit className="w-3 h-3 text-[#E1392B]" />
                    <span className="uppercase font-bold">{item.domain}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-[2px] font-bold uppercase ${
                        VERDICT_BADGE[item.verdict] || VERDICT_BADGE.neutral
                      }`}
                    >
                      {item.verdict.replace("_", " ")}
                    </span>
                    <span className="text-slate-500">
                      n={item.presentCount} present / {item.absentCount} absent
                    </span>
                  </div>
                  <div className="font-semibold truncate">{item.ruleText}</div>
                  <div className="text-[10px] text-slate-500">{item.explanation}</div>
                </div>
                <div className="font-mono text-[11px] tabular-nums shrink-0 text-right">
                  <div
                    className={`font-bold ${
                      item.marginalLiftPct >= 0 ? "text-[#10B981]" : "text-[#E1392B]"
                    }`}
                  >
                    {item.marginalLiftPct >= 0 ? "+" : ""}
                    {item.marginalLiftPct}% lift (${item.shapleyCreditUsd.toFixed(2)})
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Conf {Math.round(item.currentConfidence * 100)}% →{" "}
                    {Math.round(item.recommendedConfidence * 100)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-4 text-xs text-slate-500">
            Install a Playbook Pack or add rules in hook/template/affiliate_offer/cta_placement domains to run Causal Credit Assignment.
          </div>
        )}
      </section>
    </div>
  );
}
