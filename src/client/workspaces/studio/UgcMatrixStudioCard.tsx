import { ExternalLink, Layers, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, UgcClientStatus } from "../../../shared/types";
import {
  useCreateStudioUgcPackMutation,
  useDeleteStudioUgcPackMutation,
  useStudioUgcPacksQuery,
  useUpdateStudioUgcPackMutation,
} from "../../api/studioAcademyPitch";
import { useUiStore } from "../../stores/uiStore";

export function UgcMatrixStudioCard({ clip }: { clip: ClipRecord }) {
  const { pushToast } = useUiStore();
  const packsQuery = useStudioUgcPacksQuery();
  const createMut = useCreateStudioUgcPackMutation();
  const updateMut = useUpdateStudioUgcPackMutation();
  const deleteMut = useDeleteStudioUgcPackMutation();

  const [brandName, setBrandName] = useState("ApexSaaS Studio");
  const [platform, setPlatform] = useState("TikTok");
  const [rightsDays, setRightsDays] = useState<30 | 90 | 365 | 0>(90);
  const [whitelistingFeeUsd, setWhitelistingFeeUsd] = useState(400);
  const [buyoutTotalUsd, setBuyoutTotalUsd] = useState(1650);
  const [hook1, setHook1] = useState("Stop paying $300/mo — this $0 workflow beats agencies.");
  const [hook2, setHook2] = useState("Watch how we turn 1 take into 12 paid ad variants.");
  const [hook3, setHook3] = useState("Every media buyer asked for this 3-hook template.");

  const packs = packsQuery.data?.packs || [];

  async function handleCreatePack() {
    const res = await createMut.mutateAsync({
      clipId: clip.id,
      brandName: brandName.trim() || "Brand Partner",
      targetPlatform: platform,
      usageRightsDays: rightsDays,
      whitelistingFeeUsd,
      buyoutTotalUsd,
      hooks: [
        { id: "h1", label: "Hook 1 · Pattern Interrupt", angle: "Speed", text: hook1 },
        { id: "h2", label: "Hook 2 · Proof Receipt", angle: "ROI", text: hook2 },
        { id: "h3", label: "Hook 3 · Social Proof", angle: "Authority", text: hook3 },
      ],
    });
    pushToast({
      title: `Created 3×2×2 UGC Pack (${res.pack.permutationsCount} permutations)`,
      detail: `Review link: ${res.pack.reviewUrl}`,
      tone: "emerald",
    });
  }

  return (
    <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] text-[#10B981] font-bold flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" />
            <span>4. BRAND UGC 3×2×2 PAID-AD CREATIVE MATRIX STUDIO (12 PERMUTATIONS)</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Modular 3 Hooks × 2 Bodies × 2 CTAs with usage-rights expiry alerts &amp; public /ugc/:token client preview.
          </div>
        </div>
        <button
          type="button"
          disabled={createMut.isPending}
          onClick={() => void handleCreatePack()}
          className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1.5"
        >
          {createMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
          <span>Create 3×2×2 UGC Pack</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        <input
          aria-label="UGC Brand Name"
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
          placeholder="Brand Name"
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
        />
        <select
          aria-label="UGC Target Platform"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
        >
          <option value="TikTok">TikTok Spark Ads</option>
          <option value="Instagram Reels">Meta / IG Reels</option>
          <option value="YouTube Shorts">YouTube Shorts</option>
        </select>
        <select
          aria-label="Usage Rights Days"
          value={rightsDays}
          onChange={(e) => setRightsDays(Number(e.target.value) as 30 | 90 | 365 | 0)}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
        >
          <option value={30}>30d Rights</option>
          <option value={90}>90d Rights</option>
          <option value={365}>365d Rights</option>
          <option value={0}>Perpetual</option>
        </select>
        <input
          aria-label="Whitelisting Fee USD"
          type="number"
          value={whitelistingFeeUsd}
          onChange={(e) => setWhitelistingFeeUsd(Number(e.target.value))}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
          title="Whitelisting Fee USD"
        />
        <input
          aria-label="Buyout Total USD"
          type="number"
          value={buyoutTotalUsd}
          onChange={(e) => setBuyoutTotalUsd(Number(e.target.value))}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
          title="Buyout Total USD"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <input value={hook1} onChange={(e) => setHook1(e.target.value)} className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]" />
        <input value={hook2} onChange={(e) => setHook2(e.target.value)} className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]" />
        <input value={hook3} onChange={(e) => setHook3(e.target.value)} className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]" />
      </div>

      {packs.length > 0 && (
        <div className="space-y-2">
          {packs.map((pack) => (
            <div
              key={pack.id}
              className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold flex flex-wrap items-center gap-2">
                  <span>{pack.brandName}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981]">
                    {pack.permutationsCount} permutations
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    ${pack.buyoutTotalUsd.toFixed(0)} buyout
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-500 flex items-center gap-2">
                  {pack.expiryAlertLevel !== "ok" && <ShieldAlert className="w-3 h-3 text-[#F59E0B]" />}
                  <span>
                    {pack.targetPlatform} ·{" "}
                    {pack.usageRightsDays === 0 ? "Perpetual" : `${pack.daysUntilExpiry}d left`}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label={`Status for ${pack.brandName}`}
                  value={pack.clientStatus}
                  onChange={(e) =>
                    void updateMut.mutateAsync({
                      packId: pack.id,
                      patch: { clientStatus: e.target.value as UgcClientStatus },
                    })
                  }
                  className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[10px]"
                >
                  <option value="pending_review">pending_review</option>
                  <option value="approved">approved</option>
                  <option value="revision_requested">revision_requested</option>
                  <option value="expired">expired</option>
                </select>
                <a
                  href={pack.reviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1 font-mono text-[10px] hover:border-[#10B981]"
                >
                  <span>/ugc</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => void deleteMut.mutateAsync(pack.id)}
                  aria-label={`Delete ${pack.brandName}`}
                  className="h-7 w-7 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center justify-center text-slate-400 hover:text-[#E1392B]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
