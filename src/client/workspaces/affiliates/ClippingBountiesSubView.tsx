import { CheckCircle2, Coins, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  useCreateBountyMutation,
  useDeleteBountyMutation,
  useRecordBountyPayoutMutation,
  useUpdateBountyMutation,
  type BountiesListResponse,
} from "../../api/affiliates";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function ClippingBountiesSubView({ data }: { data?: BountiesListResponse }) {
  const { pushToast } = useUiStore();
  const createMut = useCreateBountyMutation();
  const updateMut = useUpdateBountyMutation();
  const payoutMut = useRecordBountyPayoutMutation();
  const deleteMut = useDeleteBountyMutation();

  const [showForm, setShowForm] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [platform, setPlatform] = useState("TikTok");
  const [cpmRateUsd, setCpmRateUsd] = useState(1.8);
  const [totalBudgetUsd, setTotalBudgetUsd] = useState(10000);
  const [maxPayoutPerClipUsd, setMaxPayoutPerClipUsd] = useState(750);
  const [requiredHashtagsOrLogo, setRequiredHashtagsOrLogo] = useState("#ad + brand corner bug");
  const [complianceRules, setComplianceRules] = useState("Min 25s, organic narration, no reuploads");

  const [payoutTargetId, setPayoutTargetId] = useState<string | null>(null);
  const [payoutAmount, setPayoutAmount] = useState(180);
  const [payoutViews, setPayoutViews] = useState(100000);
  const [payoutClipUrl, setPayoutClipUrl] = useState("");

  const bounties = data?.bounties || [];

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createMut.mutateAsync({
        brandName,
        platform,
        cpmRateUsd,
        totalBudgetUsd,
        maxPayoutPerClipUsd,
        requiredHashtagsOrLogo: requiredHashtagsOrLogo.trim() || null,
        complianceRules: complianceRules.trim() || null,
      });
      pushToast({ title: "Clipping bounty added", detail: brandName, tone: "emerald" });
      setBrandName("");
      setShowForm(false);
    } catch (err) {
      pushToast({
        title: "Failed to add bounty",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  const handleRecordPayout = async (e: FormEvent) => {
    e.preventDefault();
    if (!payoutTargetId) return;
    try {
      await payoutMut.mutateAsync({
        id: payoutTargetId,
        amountUsd: payoutAmount,
        verifiedViews: payoutViews,
        clipUrl: payoutClipUrl.trim() || undefined,
      });
      pushToast({
        title: "Bounty payout logged",
        detail: `$${payoutAmount.toFixed(2)} attributed`,
        tone: "emerald",
      });
      setPayoutTargetId(null);
      setPayoutClipUrl("");
    } catch (err) {
      pushToast({
        title: "Payout failed",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <div className="p-5 space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Paid Clipping Bounties & Content Rewards Pools"
          detail="Whop & brand CPM pools · projected vs verified payouts capped per clip"
          rightSlot={
            <div className="flex items-center gap-2">
              <DataExportButton entity="bounties" label="Bounties" />
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#c83024]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showForm ? "Cancel" : "New Bounty Pool"}</span>
              </button>
            </div>
          }
        />

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
          >
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Campaign / Brand (e.g., Whop Creator Pool)"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            >
              <option value="TikTok">TikTok</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="Multi-Platform">Multi-Platform</option>
            </select>
            <input
              type="number"
              step="0.05"
              value={cpmRateUsd}
              onChange={(e) => setCpmRateUsd(Number(e.target.value))}
              placeholder="CPM ($)"
              title="CPM Rate ($ per 1k views)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              type="number"
              value={totalBudgetUsd}
              onChange={(e) => setTotalBudgetUsd(Number(e.target.value))}
              placeholder="Pool Budget ($)"
              title="Total Campaign Budget ($)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              type="number"
              value={maxPayoutPerClipUsd}
              onChange={(e) => setMaxPayoutPerClipUsd(Number(e.target.value))}
              placeholder="Max / Clip ($)"
              title="Max Payout Per Clip ($)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={requiredHashtagsOrLogo}
              onChange={(e) => setRequiredHashtagsOrLogo(e.target.value)}
              placeholder="Required Hashtags / Logo"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={complianceRules}
              onChange={(e) => setComplianceRules(e.target.value)}
              placeholder="Compliance Rules"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <button
              type="submit"
              disabled={createMut.isPending}
              className="h-8 px-4 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold"
            >
              {createMut.isPending ? "Saving..." : "Launch Bounty"}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {bounties.map((b) => {
            const usedPct = Math.min(
              100,
              Math.round((b.earnedUsd / Math.max(1, b.totalBudgetUsd)) * 100)
            );
            return (
              <div
                key={b.id}
                className="p-4 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm">{b.brandName}</span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B]">
                        {b.platform}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#10B981]">
                        {b.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tags/Logo: {b.requiredHashtagsOrLogo || "Standard"} · {b.complianceRules || "No special rules"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteMut.mutateAsync(b.id)}
                    className="p-1 text-slate-400 hover:text-[#E1392B]"
                    aria-label={`Delete ${b.brandName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2 font-mono text-xs tabular-nums">
                  <div>
                    <span className="text-[10px] text-slate-500 block">CPM RATE</span>
                    <span className="font-bold">${b.cpmRateUsd.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">MAX / CLIP</span>
                    <span>${b.maxPayoutPerClipUsd.toFixed(0)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">PROJECTED</span>
                    <span className="text-[#F59E0B] font-bold">${b.projectedPayoutUsd.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">VERIFIED</span>
                    <span className="text-[#10B981] font-bold">${b.verifiedPayoutUsd.toFixed(2)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>
                      {b.verifiedViews.toLocaleString()} verified views · {b.submittedClipUrls.length} clips
                    </span>
                    <span>
                      ${b.remainingBudgetUsd.toFixed(0)} / ${b.totalBudgetUsd.toFixed(0)} pool left
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#DCE2EC] dark:bg-[#252C3B] overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${usedPct}%` }} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPayoutTargetId(b.id);
                      setPayoutViews(b.verifiedViews || 50000);
                      setPayoutAmount(Math.min(b.maxPayoutPerClipUsd, 150));
                    }}
                    className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Coins className="w-3 h-3" />
                    <span>Log Verified Payout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void updateMut.mutateAsync({
                        id: b.id,
                        patch: { status: b.status === "active" ? "paused" : "active" },
                      })
                    }
                    className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px]"
                  >
                    {b.status === "active" ? "Pause Pool" : "Resume Pool"}
                  </button>
                </div>

                {payoutTargetId === b.id && (
                  <form
                    onSubmit={handleRecordPayout}
                    className="p-3 rounded-xs border border-[#10B981]/40 bg-white dark:bg-[#151922] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
                  >
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(Number(e.target.value))}
                      placeholder="Payout ($)"
                      className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                    />
                    <input
                      type="number"
                      value={payoutViews}
                      onChange={(e) => setPayoutViews(Number(e.target.value))}
                      placeholder="Verified Views"
                      className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                    />
                    <input
                      type="url"
                      value={payoutClipUrl}
                      onChange={(e) => setPayoutClipUrl(e.target.value)}
                      placeholder="Submitted Clip URL"
                      className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-3 h-7 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold inline-flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Record Bounty Payout &amp; Attribution Event</span>
                    </button>
                  </form>
                )}
              </div>
            );
          })}
          {bounties.length === 0 && (
            <div className="lg:col-span-2 py-8 text-center text-xs text-slate-500">
              No clipping bounty campaigns yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
