import { Coins, Cpu, Laptop, Loader2, RefreshCw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import type { ComputeTier } from "../../../shared/types";
import {
  useComputeRoutingQuery,
  useUpdateComputeRoutingMutation,
} from "../../api/systemPhase8";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { NetMarginLedgerCard } from "./NetMarginLedgerCard";
import { RoiComputeThrottlerCard } from "./RoiComputeThrottlerCard";

const TIERS: Array<{ id: ComputeTier; title: string; cost: string; detail: string }> = [
  { id: "manual-free", title: "Tier 0 · Deterministic & Browser Native", cost: "$0", detail: "Zero API spend; SVG posters, WAV synth, FFmpeg local." },
  { id: "windows-pc-local", title: "Tier 1 · Windows PC LM Studio / Ollama", cost: "$0 GPU", detail: "Unlimited private inference on local GPU (127.0.0.1:1234)." },
  { id: "cloud-budget", title: "Tier 2 · Cloud Budget (Flash-Lite)", cost: "~$0.002/call", detail: "High-volume hooks, captions, QA & reflection critiques." },
  { id: "cloud-standard", title: "Tier 3 · Cloud Standard (Gemini + Search)", cost: "~$0.012/call", detail: "Live search grounding, Format DNA & deep scans." },
  { id: "cloud-flagship", title: "Tier 4 · Cloud Flagship & Paid Media", cost: "~$0.045+", detail: "ASK-gated Pro image, Omni video & Lyria music." },
];

export function ComputeControlSubView() {
  const { pushToast } = useUiStore();
  const query = useComputeRoutingQuery(true);
  const updateMut = useUpdateComputeRoutingMutation();

  const data = query.data;
  const [endpoint, setEndpoint] = useState("http://127.0.0.1:1234/v1");
  const [model, setModel] = useState("local-model");
  const [capUsd, setCapUsd] = useState(25);

  useEffect(() => {
    if (!data) return;
    setEndpoint(data.lmStudioEndpoint);
    setModel(data.lmStudioModel);
    setCapUsd(data.monthlySpendCapUsd);
  }, [data]);

  async function handleSave(tierOverride?: ComputeTier) {
    await updateMut.mutateAsync({
      ...(tierOverride ? { defaultTier: tierOverride } : {}),
      lmStudioEndpoint: endpoint.trim(),
      lmStudioModel: model.trim(),
      monthlySpendCapUsd: Number(capUsd) || 25,
    });
    pushToast({ title: "Compute Routing Updated", tone: "emerald" });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="5-Tier Compute Router & Monthly Spend Cap"
          detail={data?.lmStudioReachable ? `LM Studio Online (${data.lmStudioModels.length} models)` : "LM Studio Offline (Fallback Ready)"}
          rightSlot={
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-mono inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${query.isFetching ? "animate-spin" : ""}`} />
              <span>Probe LM Studio</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {TIERS.map((tier) => {
            const active = data?.defaultTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => void handleSave(tier.id)}
                className={`p-3 rounded-xs border text-left transition-colors ${
                  active
                    ? "border-[#E1392B] bg-[#E1392B]/10"
                    : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] hover:border-slate-400"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#E1392B]" />
                    {tier.title}
                  </span>
                  <span className="font-mono text-[10px] text-[#10B981]">{tier.cost}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{tier.detail}</p>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[#CDD5E0] dark:border-[#252C3B] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1">
              <Laptop className="w-3 h-3" /> LM Studio URL
            </span>
            <input
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">Local Model ID</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1">
              <Coins className="w-3 h-3" /> Monthly Cap ($)
            </span>
            <input
              type="number"
              min={0}
              step={1}
              value={capUsd}
              onChange={(e) => setCapUsd(Number(e.target.value) || 0)}
              className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={updateMut.isPending}
          onClick={() => void handleSave()}
          className="h-9 px-4 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          {updateMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>Save Compute Settings</span>
        </button>
      </section>

      <section className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Monthly AI Spend Ledger"
          detail={`Spent $${(data?.monthlySpendUsd ?? 0).toFixed(4)} / $${(data?.monthlySpendCapUsd ?? 25).toFixed(2)}`}
        />
        <div className="space-y-1.5 max-h-96 overflow-y-auto text-xs">
          {(data?.spendLedger || []).map((row) => (
            <div
              key={row.id}
              className="px-3 py-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-semibold truncate">
                  {row.provider} · {row.model}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  {row.createdAt.slice(0, 19).replace("T", " ")}
                </div>
              </div>
              <span className="font-mono text-[11px] text-[#10B981] shrink-0">
                ${row.estCostUsd.toFixed(4)}
              </span>
            </div>
          ))}
          {(data?.spendLedger || []).length === 0 && (
            <div className="p-6 text-center text-slate-500">$0 spent this month.</div>
          )}
        </div>
      </section>

      <RoiComputeThrottlerCard />
      <NetMarginLedgerCard />
    </div>
  );
}
