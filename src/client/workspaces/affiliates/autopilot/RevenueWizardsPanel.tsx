import { ExternalLink, Loader2, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import type {
  AffiliateOfferRecord,
  ClippingBountyRecord,
  RevenueWizardId,
  RevenueWizardRunResult,
} from "../../../../shared/types";
import { useRunWizardMutation, useWizardsCatalogQuery } from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";

export function RevenueWizardsPanel({
  offers,
  bounties,
}: {
  offers: AffiliateOfferRecord[];
  bounties: ClippingBountyRecord[];
}) {
  const { pushToast } = useUiStore();
  const catalogQuery = useWizardsCatalogQuery();
  const runWizard = useRunWizardMutation();

  const [mode, setMode] = useState<"auto_execute" | "guided_preview">("auto_execute");
  const [selectedOfferId, setSelectedOfferId] = useState(offers[0]?.id || "");
  const [selectedBountyId, setSelectedBountyId] = useState(bounties[0]?.id || "");
  const [keyword, setKeyword] = useState("KIT");
  const [brandName, setBrandName] = useState("CreatorStack Pro");
  const [baseRateUsd, setBaseRateUsd] = useState(900);
  const [lastResult, setLastResult] = useState<RevenueWizardRunResult | null>(null);

  const wizards = catalogQuery.data?.wizards || [];

  async function handleRun(wizardId: RevenueWizardId) {
    try {
      const res = await runWizard.mutateAsync({
        wizardId,
        mode,
        offerId: selectedOfferId || offers[0]?.id,
        bountyId: selectedBountyId || bounties[0]?.id,
        keyword,
        brandName,
        baseRateUsd,
        targetLanguages: ["de", "es", "fr"],
      });
      setLastResult(res);
      pushToast({
        title: `Wizard Completed (${wizardId})`,
        detail: res.summary,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Wizard Run Failed",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title="5 Interactive Goal-Driven Money Wizards"
        detail="Run step-by-step Guided Preview or 1-Click Auto across all 9 workspaces"
        rightSlot={
          <div className="inline-flex rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setMode("guided_preview")}
              className={`h-7 px-2.5 font-semibold ${
                mode === "guided_preview"
                  ? "bg-[#151922] text-white dark:bg-white dark:text-[#0B0E14]"
                  : "bg-[#F8FAFC] dark:bg-[#0E1117] text-slate-500"
              }`}
            >
              Guided Preview
            </button>
            <button
              type="button"
              onClick={() => setMode("auto_execute")}
              className={`h-7 px-2.5 font-semibold ${
                mode === "auto_execute"
                  ? "bg-[#E1392B] text-white"
                  : "bg-[#F8FAFC] dark:bg-[#0E1117] text-slate-500"
              }`}
            >
              1-Click Auto
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">PRIMARY OFFER</span>
          <select
            value={selectedOfferId || offers[0]?.id || ""}
            onChange={(e) => setSelectedOfferId(e.target.value)}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.partnerName} (${o.estEpcUsd.toFixed(2)} EPC)
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">BOUNTY POOL</span>
          <select
            value={selectedBountyId || bounties[0]?.id || ""}
            onChange={(e) => setSelectedBountyId(e.target.value)}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            {bounties.map((b) => (
              <option key={b.id} value={b.id}>
                {b.brandName} (${b.cpmRateUsd} CPM)
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">DM TRIGGER KEYWORD</span>
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="KIT"
            className="w-full h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">UGC BRAND</span>
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">BASE RATE ($)</span>
            <input
              type="number"
              value={baseRateUsd}
              onChange={(e) => setBaseRateUsd(Number(e.target.value))}
              className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {wizards.map((w) => (
          <div
            key={w.id}
            className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="font-display text-sm font-bold">{w.title}</div>
              <div className="text-[11px] text-slate-500">{w.subtitle}</div>
              <div className="text-[11px] text-emerald-700 dark:text-[#10B981]">
                {w.outcome}
              </div>
            </div>
            <button
              type="button"
              disabled={runWizard.isPending}
              onClick={() => void handleRun(w.id)}
              className="h-8 px-3 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B0E14] hover:opacity-90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {runWizard.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5 text-[#E1392B]" />
              )}
              <span>{mode === "auto_execute" ? "Run 1-Click Auto" : "Preview Steps"}</span>
            </button>
          </div>
        ))}
      </div>

      {lastResult && (
        <div className="p-3.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold inline-flex items-center gap-1.5 text-emerald-700 dark:text-[#10B981]">
              <Sparkles className="w-4 h-4" />
              <span>{lastResult.summary}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              {lastResult.links.leadMagnetUrl && (
                <a
                  href={lastResult.links.leadMagnetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-xs bg-white dark:bg-[#151922] border border-[#10B981]/40 inline-flex items-center gap-1"
                >
                  <span>Open {lastResult.links.leadMagnetUrl}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {lastResult.links.ugcPreviewUrl && (
                <a
                  href={lastResult.links.ugcPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded-xs bg-white dark:bg-[#151922] border border-[#10B981]/40 inline-flex items-center gap-1"
                >
                  <span>Open {lastResult.links.ugcPreviewUrl}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {lastResult.steps.map((s) => (
              <div
                key={s.stepNumber}
                className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]"
              >
                <div className="font-mono text-[10px] flex justify-between">
                  <span>STEP {s.stepNumber}</span>
                  <span className={s.gateMode === "ASK" ? "text-[#E1392B]" : "text-[#10B981]"}>
                    {s.gateMode}
                  </span>
                </div>
                <div className="font-semibold text-[11px] mt-0.5">{s.title}</div>
                <div className="text-[10px] text-slate-500">{s.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
