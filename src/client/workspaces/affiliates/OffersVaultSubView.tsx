import { Plus, Repeat, ShoppingBag, Trash2, Zap } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  AffiliateOfferRecord,
  OfferTrack,
  PayoutModel,
} from "../../../shared/types";
import {
  useCreateOfferMutation,
  useDeleteOfferMutation,
  useUpdateOfferMutation,
  type OffersListResponse,
} from "../../api/affiliates";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function OffersVaultSubView({ data }: { data?: OffersListResponse }) {
  const { pushToast, setSelectedEntity } = useUiStore();
  const createMut = useCreateOfferMutation();
  const updateMut = useUpdateOfferMutation();
  const deleteMut = useDeleteOfferMutation();

  const [showCreate, setShowCreate] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [niche, setNiche] = useState("tech-ai");
  const [track, setTrack] = useState<OfferTrack>("evergreen_recurring");
  const [payoutModel, setPayoutModel] = useState<PayoutModel>("monthly_recurring");
  const [offerHook, setOfferHook] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [commissionPct, setCommissionPct] = useState(30);
  const [cookieDays, setCookieDays] = useState(60);
  const [estEpcUsd, setEstEpcUsd] = useState(2.4);
  const [est12mLtvUsd, setEst12mLtvUsd] = useState(144);
  const [estLifetimeLtvUsd, setEstLifetimeLtvUsd] = useState(310);
  const [trendDecayHours, setTrendDecayHours] = useState(72);
  const [amazonAsin, setAmazonAsin] = useState("");
  const [tiktokShopSku, setTiktokShopSku] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [haloNotes, setHaloNotes] = useState("");

  const evergreen = data?.evergreen || [];
  const quickTrend = data?.quickTrend || [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createMut.mutateAsync({
        partnerName,
        niche,
        track,
        payoutModel,
        offerHook,
        destinationUrl,
        commissionPct,
        cookieDays,
        estEpcUsd,
        est12mLtvUsd: track === "evergreen_recurring" ? est12mLtvUsd : estEpcUsd * 12,
        estLifetimeLtvUsd: track === "evergreen_recurring" ? estLifetimeLtvUsd : estEpcUsd * 12,
        trendDecayHours: track === "quick_trend" ? trendDecayHours : null,
        amazonAsin: amazonAsin.trim() || null,
        tiktokShopSku: tiktokShopSku.trim() || null,
        couponCode: couponCode.trim() || null,
        commerceMeta: {
          productTagChecklist: {
            ytShoppingTagged: Boolean(amazonAsin.trim()),
            tiktokShopTagged: Boolean(tiktokShopSku.trim()),
            pinnedCommentAdded: false,
          },
          haloNotes: haloNotes.trim() || undefined,
        },
      });
      pushToast({ title: "Affiliate offer saved", detail: partnerName, tone: "emerald" });
      setPartnerName("");
      setOfferHook("");
      setDestinationUrl("");
      setAmazonAsin("");
      setTiktokShopSku("");
      setCouponCode("");
      setHaloNotes("");
      setShowCreate(false);
    } catch (err) {
      pushToast({
        title: "Failed to save offer",
        detail: err instanceof Error ? err.message : "Validation error",
        tone: "crimson",
      });
    }
  };

  const toggleChecklist = async (
    offer: AffiliateOfferRecord,
    field: "ytShoppingTagged" | "tiktokShopTagged" | "pinnedCommentAdded"
  ) => {
    const prev = offer.commerceMeta?.productTagChecklist || {
      ytShoppingTagged: false,
      tiktokShopTagged: false,
      pinnedCommentAdded: false,
    };
    await updateMut.mutateAsync({
      id: offer.id,
      patch: {
        commerceMeta: {
          ...(offer.commerceMeta || {}),
          productTagChecklist: { ...prev, [field]: !prev[field] },
        },
      },
    });
  };

  const renderOfferCard = (offer: AffiliateOfferRecord, accent: "emerald" | "amber") => {
    const checklist = offer.commerceMeta?.productTagChecklist || {
      ytShoppingTagged: false,
      tiktokShopTagged: false,
      pinnedCommentAdded: false,
    };
    return (
      <div
        key={offer.id}
        onClick={() => setSelectedEntity({ id: offer.id, type: "offer", label: offer.partnerName })}
        className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 cursor-pointer hover:border-[#E1392B]"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-xs">{offer.partnerName}</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B] text-slate-500">
                {offer.payoutModel}
              </span>
              {offer.track === "quick_trend" && offer.trendDecayHours && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-amber-500/15 text-[#F59E0B] font-semibold">
                  {offer.trendDecayHours}h DECAY
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{offer.offerHook}</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void deleteMut.mutateAsync(offer.id);
            }}
            aria-label={`Delete ${offer.partnerName}`}
            className="p-1 text-slate-400 hover:text-[#E1392B]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
          <div>
            <span className="text-slate-500 block text-[10px]">COMM / COOKIE</span>
            <span>{offer.commissionPct}% · {offer.cookieDays}d</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">EST EPC</span>
            <span>${offer.estEpcUsd.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">
              {accent === "emerald" ? "12M / LIFE LTV" : "COUPON"}
            </span>
            <span className={accent === "emerald" ? "text-[#10B981] font-bold" : ""}>
              {accent === "emerald"
                ? `$${offer.est12mLtvUsd.toFixed(0)} / $${offer.estLifetimeLtvUsd.toFixed(0)}`
                : offer.couponCode || "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">LIVE REV</span>
            <span className="text-[#10B981] font-bold">${(offer.realRevenueUsd || 0).toFixed(2)}</span>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] text-[10px] font-mono"
          onClick={(e) => e.stopPropagation()}
        >
          {offer.amazonAsin && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-sky-500/10 text-sky-400 border border-sky-500/30">
              <ShoppingBag className="w-2.5 h-2.5" />
              ASIN: {offer.amazonAsin}
            </span>
          )}
          {offer.tiktokShopSku && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/10 text-[#E1392B] border border-[#E1392B]/30">
              <ShoppingBag className="w-2.5 h-2.5" />
              TT SKU: {offer.tiktokShopSku}
            </span>
          )}
          <button
            type="button"
            onClick={() => void toggleChecklist(offer, "ytShoppingTagged")}
            className={`px-1.5 py-0.5 rounded-[2px] border ${
              checklist.ytShoppingTagged
                ? "border-[#10B981]/50 text-[#10B981] bg-[#10B981]/10"
                : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
            }`}
          >
            YT Shopping {checklist.ytShoppingTagged ? "✓" : "○"}
          </button>
          <button
            type="button"
            onClick={() => void toggleChecklist(offer, "tiktokShopTagged")}
            className={`px-1.5 py-0.5 rounded-[2px] border ${
              checklist.tiktokShopTagged
                ? "border-[#10B981]/50 text-[#10B981] bg-[#10B981]/10"
                : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
            }`}
          >
            TikTok Tag {checklist.tiktokShopTagged ? "✓" : "○"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500">
          Dual-Track Portfolio: compound 12-month SaaS LTV alongside high-velocity Quick-Trend CPA &amp; Native Commerce ASIN/SKU tagging (+110% YT Shopping clicks).
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#c83024]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showCreate ? "Close Form" : "New Affiliate Offer"}</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
        >
          <input
            required
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            placeholder="Partner Name (e.g., Descript Pro)"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={track}
            onChange={(e) => {
              const next = e.target.value as OfferTrack;
              setTrack(next);
              if (next === "quick_trend") setPayoutModel("cpa_onetime");
              else setPayoutModel("monthly_recurring");
            }}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="evergreen_recurring">Evergreen Recurring / LTV</option>
            <option value="quick_trend">Quick-Trend CPA</option>
          </select>
          <select
            value={payoutModel}
            onChange={(e) => setPayoutModel(e.target.value as PayoutModel)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="monthly_recurring">Monthly Recurring</option>
            <option value="yearly_recurring">Yearly Recurring</option>
            <option value="lifetime_revshare">Lifetime Revshare</option>
            <option value="cpa_onetime">CPA One-Time</option>
          </select>
          <input
            required
            type="url"
            value={destinationUrl}
            onChange={(e) => setDestinationUrl(e.target.value)}
            placeholder="https://partner.com/?ref=clipstudio"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            required
            value={offerHook}
            onChange={(e) => setOfferHook(e.target.value)}
            placeholder="Offer hook (e.g., 30% off Pro + free preset pack)"
            className="md:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={amazonAsin}
            onChange={(e) => setAmazonAsin(e.target.value)}
            placeholder="Amazon ASIN (e.g., B0D9XYZ123)"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={tiktokShopSku}
            onChange={(e) => setTiktokShopSku(e.target.value)}
            placeholder="TikTok Shop SKU"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            type="number"
            step="0.1"
            value={estEpcUsd}
            onChange={(e) => setEstEpcUsd(Number(e.target.value))}
            placeholder="Est EPC ($)"
            title="Estimated EPC ($)"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            type="number"
            value={commissionPct}
            onChange={(e) => setCommissionPct(Number(e.target.value))}
            placeholder="Comm %"
            title="Commission %"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          {track === "evergreen_recurring" ? (
            <>
              <input
                type="number"
                value={est12mLtvUsd}
                onChange={(e) => setEst12mLtvUsd(Number(e.target.value))}
                placeholder="Est 12m LTV ($)"
                title="Estimated 12-Month LTV ($)"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
              <input
                type="number"
                value={estLifetimeLtvUsd}
                onChange={(e) => setEstLifetimeLtvUsd(Number(e.target.value))}
                placeholder="Est Lifetime LTV ($)"
                title="Estimated Lifetime LTV ($)"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </>
          ) : (
            <>
              <input
                type="number"
                value={trendDecayHours}
                onChange={(e) => setTrendDecayHours(Number(e.target.value))}
                placeholder="Trend Decay (hrs)"
                title="Trend Decay Window (hours)"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Coupon Code"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </>
          )}
          <input
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            placeholder="Niche (tech-ai, finance...)"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={haloNotes}
            onChange={(e) => setHaloNotes(e.target.value)}
            placeholder="Cross-platform Halo Effect notes"
            className="md:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={createMut.isPending}
            className="h-8 px-4 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold hover:opacity-90"
          >
            {createMut.isPending ? "Saving..." : "Save Offer"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="p-4 rounded-xs border border-emerald-500/35 bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title="Track A · Evergreen Recurring & Lifetime LTV"
            detail={`${evergreen.length} offers`}
            rightSlot={<Repeat className="w-4 h-4 text-[#10B981]" />}
          />
          <div className="space-y-2.5">
            {evergreen.map((o) => renderOfferCard(o, "emerald"))}
            {evergreen.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                No evergreen recurring offers yet. Add a monthly/yearly/lifetime revshare partner above.
              </div>
            )}
          </div>
        </section>

        <section className="p-4 rounded-xs border border-amber-500/35 bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title="Track B · Quick-Trend CPA & Native Commerce"
            detail={`${quickTrend.length} offers`}
            rightSlot={<Zap className="w-4 h-4 text-[#F59E0B]" />}
          />
          <div className="space-y-2.5">
            {quickTrend.map((o) => renderOfferCard(o, "amber"))}
            {quickTrend.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                No quick-trend CPA offers yet. Add one with decay urgency + ASIN/SKU tagging.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
