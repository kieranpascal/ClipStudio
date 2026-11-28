import { Copy, ExternalLink, Handshake, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { MediaKitConfig, SponsorDealDetail } from "../../../shared/types";
import {
  useCreateSponsorMutation,
  useDeleteSponsorMutation,
  useMediaKitQuery,
  useSponsorsQuery,
  useUpdateMediaKitMutation,
} from "../../api/funnels";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { SponsorBuyoutCalculatorPanel } from "./SponsorBuyoutCalculatorPanel";

export function SponsorsMediaKitSubView() {
  const { pushToast } = useUiStore();
  const sponsorsQuery = useSponsorsQuery();
  const kitQuery = useMediaKitQuery();
  const createSponsorMut = useCreateSponsorMutation();
  const deleteSponsorMut = useDeleteSponsorMutation();
  const updateKitMut = useUpdateMediaKitMutation();

  const sponsors = sponsorsQuery.data?.sponsors || [];
  const kit = kitQuery.data;

  const [brand, setBrand] = useState("");
  const [dealModel, setDealModel] = useState("flat_fee");
  const [estMonthlyUsd, setEstMonthlyUsd] = useState(2000);
  const [deliverablesText, setDeliverablesText] = useState("2x Shorts, 1x Pinned /go CTA");
  const [invoiceStatus, setInvoiceStatus] = useState<"draft" | "sent" | "paid">("draft");

  const [cfg, setCfg] = useState<MediaKitConfig | null>(null);
  useEffect(() => {
    if (kit?.config && !cfg) {
      setCfg(kit.config);
    }
  }, [kit?.config, cfg]);

  const activeCfg: MediaKitConfig = cfg ||
    kit?.config || {
      creatorName: "ClipStudio Creator Network",
      handle: "@clipstudio",
      tagline: "Short-Form Vertical Distribution & Native Commerce",
      niche: "tech-ai",
      contactEmail: "partners@clipstudio.local",
      basePostRateUsd: 1200,
      usageRightsPct: 35,
      exclusivityPct: 75,
      bundlePostsCount: 5,
      bundleDiscountPct: 15,
      featuredNiches: ["tech-ai", "finance", "gaming"],
    };

  const single = Math.round(activeCfg.basePostRateUsd);
  const withUsage = Math.round(single * (1 + activeCfg.usageRightsPct / 100));
  const withExcl = Math.round(single * (1 + activeCfg.exclusivityPct / 100));
  const bundleTotal = Math.round(
    single * activeCfg.bundlePostsCount * (1 - activeCfg.bundleDiscountPct / 100)
  );
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleCreateSponsor = async (e: FormEvent) => {
    e.preventDefault();
    await createSponsorMut.mutateAsync({
      brand,
      dealModel,
      estMonthlyUsd,
      deliverables: deliverablesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      invoiceStatus,
      status: "active",
    });
    setBrand("");
    pushToast({ title: "Sponsor deal added", detail: brand, tone: "emerald" });
  };

  const handleSaveKit = async (e: FormEvent) => {
    e.preventDefault();
    await updateKitMut.mutateAsync(activeCfg);
    pushToast({ title: "Media Kit & Rate Card saved", detail: "/mediakit updated", tone: "emerald" });
  };

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Sponsors CRM & Deliverables Pipeline"
          detail={`${sponsors.length} sponsor deals`}
          rightSlot={<Handshake className="w-4 h-4 text-[#10B981]" />}
        />

        <form onSubmit={handleCreateSponsor} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <input
            required
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Sponsor Brand (e.g., NordVPN)"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={dealModel}
            onChange={(e) => setDealModel(e.target.value)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="flat_fee">Flat Fee</option>
            <option value="cpm">CPM Performance</option>
            <option value="dynamic_yt_segment">Dynamic YT Brand Segment</option>
            <option value="hybrid_retainer">Hybrid Retainer</option>
          </select>
          <input
            type="number"
            value={estMonthlyUsd}
            onChange={(e) => setEstMonthlyUsd(Number(e.target.value))}
            placeholder="Est Monthly ($)"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={invoiceStatus}
            onChange={(e) => setInvoiceStatus(e.target.value as typeof invoiceStatus)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="draft">Invoice: Draft</option>
            <option value="sent">Invoice: Sent</option>
            <option value="paid">Invoice: Paid</option>
          </select>
          <input
            value={deliverablesText}
            onChange={(e) => setDeliverablesText(e.target.value)}
            placeholder="Deliverables (comma-separated)"
            className="sm:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            className="sm:col-span-2 h-8 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Sponsor Deal</span>
          </button>
        </form>

        <div className="space-y-2 max-h-80 overflow-y-auto">
          {sponsors.map((sp) => {
            const detail = (sp.mediakitConfig || {}) as SponsorDealDetail;
            return (
              <div
                key={sp.id}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{sp.brand}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B]">
                      {sp.dealModel || "flat_fee"}
                    </span>
                    <span className="font-mono text-[10px] text-[#10B981]">
                      ${sp.estMonthlyUsd.toLocaleString()}/mo
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {(detail.deliverables || []).join(" · ") || sp.ctaHook || "Standard integration"} · Invoice:{" "}
                    <span className="font-mono">{detail.invoiceStatus || "draft"}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteSponsorMut.mutateAsync(sp.id)}
                  className="p-1 text-slate-400 hover:text-[#E1392B]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Media Kit & Rate Card Calculator */}
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="telemetry"
          title="Live Auto-Generated Media Kit & Rate Card"
          detail="/mediakit public page"
          rightSlot={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(`${origin}/mediakit`);
                  pushToast({ title: "Copied /mediakit URL", detail: `${origin}/mediakit`, tone: "emerald" });
                }}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy URL</span>
              </button>
              <a
                href="/mediakit"
                target="_blank"
                rel="noopener noreferrer"
                className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#0B0E14] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Preview /mediakit</span>
              </a>
            </div>
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">SINGLE POST</div>
            <div className="text-sm font-bold">${single.toLocaleString()}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">+ USAGE RIGHTS</div>
            <div className="text-sm font-bold text-[#10B981]">${withUsage.toLocaleString()}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">+ EXCLUSIVITY</div>
            <div className="text-sm font-bold text-[#F59E0B]">${withExcl.toLocaleString()}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">{activeCfg.bundlePostsCount}-POST BUNDLE</div>
            <div className="text-sm font-bold text-[#10B981]">${bundleTotal.toLocaleString()}</div>
          </div>
        </div>

        <form onSubmit={handleSaveKit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={activeCfg.creatorName}
              onChange={(e) => setCfg({ ...activeCfg, creatorName: e.target.value })}
              placeholder="Creator / Network Name"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              value={activeCfg.handle}
              onChange={(e) => setCfg({ ...activeCfg, handle: e.target.value })}
              placeholder="@handle"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              value={activeCfg.contactEmail}
              onChange={(e) => setCfg({ ...activeCfg, contactEmail: e.target.value })}
              placeholder="partners@domain.com"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              type="number"
              min={50}
              value={activeCfg.basePostRateUsd}
              onChange={(e) =>
                setCfg({ ...activeCfg, basePostRateUsd: Number(e.target.value) || 500 })
              }
              placeholder="Base Post Rate ($)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span>Paid Usage Rights Uplift (+25–75%)</span>
              <span className="text-[#10B981]">+{activeCfg.usageRightsPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={75}
              step={5}
              value={activeCfg.usageRightsPct}
              onChange={(e) => setCfg({ ...activeCfg, usageRightsPct: Number(e.target.value) })}
              className="w-full accent-[#E1392B]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span>Category Exclusivity Uplift (+50–200%)</span>
              <span className="text-[#F59E0B]">+{activeCfg.exclusivityPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={10}
              value={activeCfg.exclusivityPct}
              onChange={(e) => setCfg({ ...activeCfg, exclusivityPct: Number(e.target.value) })}
              className="w-full accent-[#E1392B]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span>5-Post Bundle Discount</span>
              <span>{activeCfg.bundleDiscountPct}% off</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={5}
              value={activeCfg.bundleDiscountPct}
              onChange={(e) => setCfg({ ...activeCfg, bundleDiscountPct: Number(e.target.value) })}
              className="w-full accent-[#10B981]"
            />
          </label>

          <button
            type="submit"
            disabled={updateKitMut.isPending}
            className="h-8 px-4 rounded-xs bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0B0E14] font-semibold"
          >
            {updateKitMut.isPending ? "Saving..." : "Save Media Kit & Rate Card"}
          </button>
        </form>
      </section>

      <SponsorBuyoutCalculatorPanel />
    </div>
  );
}
