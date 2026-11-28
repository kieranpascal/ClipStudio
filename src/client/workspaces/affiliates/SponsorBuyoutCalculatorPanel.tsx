import { Calculator, Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { SponsorBuyoutInput } from "../../../shared/types";
import { useSponsorBuyoutCalcMutation } from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function SponsorBuyoutCalculatorPanel() {
  const { pushToast } = useUiStore();
  const calcMut = useSponsorBuyoutCalcMutation();

  const [brandName, setBrandName] = useState("ApexSaaS");
  const [pricingBasis, setPricingBasis] = useState<"flat_fee" | "cpm">("flat_fee");
  const [baseFlatFeeUsd, setBaseFlatFeeUsd] = useState(1400);
  const [baseCpmUsd, setBaseCpmUsd] = useState(24);
  const [organicReachBaseline, setOrganicReachBaseline] = useState(65000);
  const [whitelistingDays, setWhitelistingDays] = useState<0 | 30 | 90 | 365>(90);
  const [rawFootageBuyout, setRawFootageBuyout] = useState(true);
  const [exclusivityDays, setExclusivityDays] = useState<0 | 30 | 90 | 180 | 365>(90);
  const [bundleCount, setBundleCount] = useState(2);

  async function handleCalculate(e: FormEvent) {
    e.preventDefault();
    const payload: SponsorBuyoutInput = {
      brandName: brandName.trim() || undefined,
      pricingBasis,
      baseFlatFeeUsd,
      baseCpmUsd,
      organicReachBaseline,
      whitelistingDays,
      rawFootageBuyout,
      exclusivityDays,
      bundleCount,
    };
    await calcMut.mutateAsync(payload);
    pushToast({ title: "Buyout & Counter-Offer Calculated", tone: "emerald" });
  }

  const res = calcMut.data;

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title="Sponsor Counter-Offer, Paid Whitelisting & Buyout Calculator"
        detail="Transparent Walk-Away Floor, Recommended Counter-Offer, Anchor Ask & Brand-Voice Negotiation Script"
        rightSlot={<Calculator className="w-4 h-4 text-[#E1392B]" />}
      />

      <form onSubmit={(e) => void handleCalculate(e)} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs items-end">
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Brand</span>
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Basis</span>
          <select
            value={pricingBasis}
            onChange={(e) => setPricingBasis(e.target.value as "flat_fee" | "cpm")}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="flat_fee">Flat Fee</option>
            <option value="cpm">CPM</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">
            {pricingBasis === "flat_fee" ? "Base Fee ($)" : "Base CPM ($)"}
          </span>
          <input
            type="number"
            min={1}
            value={pricingBasis === "flat_fee" ? baseFlatFeeUsd : baseCpmUsd}
            onChange={(e) =>
              pricingBasis === "flat_fee"
                ? setBaseFlatFeeUsd(Number(e.target.value) || 500)
                : setBaseCpmUsd(Number(e.target.value) || 15)
            }
            className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Reach Baseline</span>
          <input
            type="number"
            min={1000}
            step={1000}
            value={organicReachBaseline}
            onChange={(e) => setOrganicReachBaseline(Number(e.target.value) || 10000)}
            className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Whitelisting</span>
          <select
            value={whitelistingDays}
            onChange={(e) => setWhitelistingDays(Number(e.target.value) as 0 | 30 | 90 | 365)}
            className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value={0}>0d (None)</option>
            <option value={30}>30 days (+35%)</option>
            <option value={90}>90 days (+75%)</option>
            <option value={365}>365 days (+160%)</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Exclusivity</span>
          <select
            value={exclusivityDays}
            onChange={(e) => setExclusivityDays(Number(e.target.value) as 0 | 30 | 90 | 180 | 365)}
            className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value={0}>0d</option>
            <option value={30}>30d (+40%)</option>
            <option value={90}>90d (+85%)</option>
            <option value={180}>180d (+135%)</option>
            <option value={365}>365d (+200%)</option>
          </select>
        </label>
        <div className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Bundle / Raw</span>
          <div className="flex items-center gap-2 h-8">
            <input
              type="number"
              min={1}
              max={20}
              value={bundleCount}
              onChange={(e) => setBundleCount(Number(e.target.value) || 1)}
              className="w-12 h-8 px-1.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={rawFootageBuyout}
                onChange={(e) => setRawFootageBuyout(e.target.checked)}
                className="accent-[#E1392B]"
              />
              <span>Raw</span>
            </label>
          </div>
        </div>
        <button
          type="submit"
          disabled={calcMut.isPending}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold"
        >
          Calculate Buyout
        </button>
      </form>

      {res && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B]">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums text-xs">
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">WALK-AWAY FLOOR</div>
                <div className="text-sm font-bold text-[#F59E0B]">${res.walkAwayFloorUsd.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10">
                <div className="text-[10px] text-[#10B981]">RECOMMENDED</div>
                <div className="text-sm font-bold text-[#10B981]">${res.recommendedCounterUsd.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">ANCHOR ASK</div>
                <div className="text-sm font-bold">${res.anchorAskUsd.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">EFFECTIVE CPM</div>
                <div className="text-sm font-bold">${res.effectiveCpmUsd.toFixed(2)}</div>
              </div>
            </div>
            <div className="space-y-1 text-[11px] font-mono">
              {res.lineItems.map((item) => (
                <div key={item.label} className="flex justify-between gap-2 text-slate-500">
                  <span>{item.label}</span>
                  <span className="font-semibold text-slate-200">${item.amountUsd.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>NEGOTIATION SCRIPT ({res.brandVoiceUsed})</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(res.negotiationScript);
                  pushToast({ title: "Negotiation script copied", tone: "emerald" });
                }}
                className="inline-flex items-center gap-1 text-[#10B981]"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Script</span>
              </button>
            </div>
            <pre className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] font-mono whitespace-pre-wrap leading-relaxed">
              {res.negotiationScript}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
