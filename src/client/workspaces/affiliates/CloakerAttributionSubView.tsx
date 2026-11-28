import { Copy, ExternalLink, Link2, Plus, Send, Ticket, Trash2, Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AffiliateOfferRecord } from "../../../shared/types";
import {
  useAttributionsQuery,
  useCloakedLinksQuery,
  useCreateCloakedLinkMutation,
  useDeleteCloakedLinkMutation,
  useFireTestPostbackMutation,
  useImportAttributionCsvMutation,
  useRecordCouponMutation,
} from "../../api/affiliates";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function CloakerAttributionSubView({ offers }: { offers: AffiliateOfferRecord[] }) {
  const { pushToast } = useUiStore();
  const linksQuery = useCloakedLinksQuery();
  const attrQuery = useAttributionsQuery();
  const createLinkMut = useCreateCloakedLinkMutation();
  const deleteLinkMut = useDeleteCloakedLinkMutation();
  const couponMut = useRecordCouponMutation();
  const csvMut = useImportAttributionCsvMutation();
  const postbackMut = useFireTestPostbackMutation();

  const [slug, setSlug] = useState("");
  const [label, setLabel] = useState("");
  const [defaultOfferId, setDefaultOfferId] = useState(offers[0]?.id || "");
  const [subClipId, setSubClipId] = useState("clip_01");
  const [subPlatform, setSubPlatform] = useState("tiktok");
  const [subVariant, setSubVariant] = useState("hookA");

  const [couponOfferId, setCouponOfferId] = useState(offers[0]?.id || "");
  const [couponCode, setCouponCode] = useState("CREATOR20");
  const [couponAmount, setCouponAmount] = useState(29);

  const [pbNetwork, setPbNetwork] = useState("partnerstack");
  const [pbType, setPbType] = useState<"conversion_initial" | "conversion_renewal" | "refund_clawback">("conversion_initial");
  const [pbAmount, setPbAmount] = useState(49);

  const [csvNetwork, setCsvNetwork] = useState("partnerstack");
  const [csvText, setCsvText] = useState(
    "transaction_id,amount,subid,event_type,date\ntx_demo_101,45.00,clip_01_tiktok_hookA,conversion_initial,2026-11-28T00:00:00Z"
  );

  const links = linksQuery.data?.links || [];
  const events = attrQuery.data?.events || [];
  const summary = attrQuery.data?.summary;
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleCreateLink = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createLinkMut.mutateAsync({
        slug,
        label,
        defaultOfferId: defaultOfferId || offers[0]?.id || "",
      });
      pushToast({ title: "Cloaked link created", detail: `/go/${slug}`, tone: "emerald" });
      setSlug("");
      setLabel("");
    } catch (err) {
      pushToast({
        title: "Failed to create /go link",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
          <StudioSectionHeader
            zone="action"
            title="Live /go/:slug Link Cloaker & Dynamic Sub-ID Builder"
            detail="HTTP 302 redirect · sets cs_click_id cookie & logs link_click"
          />

          <form onSubmit={handleCreateLink} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="slug (e.g., studio-pro)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (e.g., Bio Kit Link)"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <select
              value={defaultOfferId || offers[0]?.id || ""}
              onChange={(e) => setDefaultOfferId(e.target.value)}
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.partnerName}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={createLinkMut.isPending || offers.length === 0}
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create /go</span>
            </button>
          </form>

          <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] grid grid-cols-3 gap-2 text-xs">
            <input
              value={subClipId}
              onChange={(e) => setSubClipId(e.target.value)}
              placeholder="clip_id"
              className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={subPlatform}
              onChange={(e) => setSubPlatform(e.target.value)}
              placeholder="platform"
              className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={subVariant}
              onChange={(e) => setSubVariant(e.target.value)}
              placeholder="variant"
              className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {links.map((link) => {
              const builtUrl = `${origin}/go/${link.slug}?clip_id=${encodeURIComponent(subClipId)}&platform=${encodeURIComponent(subPlatform)}&variant=${encodeURIComponent(subVariant)}`;
              return (
                <div
                  key={link.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-2">
                      <Link2 className="w-3.5 h-3.5 text-[#E1392B]" />
                      <span>{link.label}</span>
                      <span className="font-mono text-[11px] text-[#10B981]">
                        {link.clickCount} clicks
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                      /go/{link.slug}?clip_id={subClipId}&amp;platform={subPlatform}&amp;variant={subVariant}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(builtUrl);
                        pushToast({ title: "Copied /go URL", detail: builtUrl, tone: "emerald" });
                      }}
                      className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <a
                      href={builtUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center"
                      title="Test 302 Redirect"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void deleteLinkMut.mutateAsync(link.id)}
                      className="h-7 w-7 rounded-xs text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
          <StudioSectionHeader
            zone="action"
            title="3-Layer Conversion Attribution Tools"
            detail="S2S HMAC Webhook · Coupon Redeem · CSV Reconciler"
          />

          {/* Layer 1 */}
          <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[10px] uppercase text-[#10B981]">
              Layer 1 · S2S Postback Webhook (HMAC-SHA256)
            </div>
            <div className="font-mono text-[11px] text-slate-400 break-all">
              POST {origin}/api/webhooks/postback/{pbNetwork}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={pbNetwork}
                onChange={(e) => setPbNetwork(e.target.value)}
                className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              />
              <select
                value={pbType}
                onChange={(e) => setPbType(e.target.value as typeof pbType)}
                className="h-7 px-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              >
                <option value="conversion_initial">Initial</option>
                <option value="conversion_renewal">Renewal</option>
                <option value="refund_clawback">Clawback</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={pbAmount}
                onChange={(e) => setPbAmount(Number(e.target.value))}
                className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await postbackMut.mutateAsync({
                    network: pbNetwork,
                    eventType: pbType,
                    amountUsd: pbAmount,
                    offerId: offers[0]?.id,
                  });
                  pushToast({
                    title: "Signed Postback Attributed",
                    detail: `${res.event.eventType} ($${res.event.amountUsd})`,
                    tone: "emerald",
                  });
                } catch (err) {
                  pushToast({
                    title: "Postback Test Blocked",
                    detail: err instanceof Error ? err.message : "Configure vault secret first",
                    tone: "amber",
                  });
                }
              }}
              className="h-7 px-3 rounded-xs bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0B0E14] font-semibold inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>Test-Fire Signed S2S Postback</span>
            </button>
          </div>

          {/* Layer 2 */}
          <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[10px] uppercase text-[#F59E0B]">
              Layer 2 · Unique Coupon Code Attribution
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={couponOfferId || offers[0]?.id || ""}
                onChange={(e) => setCouponOfferId(e.target.value)}
                className="h-7 px-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              >
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.partnerName}
                  </option>
                ))}
              </select>
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="CODE"
                className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              />
              <input
                type="number"
                step="0.01"
                value={couponAmount}
                onChange={(e) => setCouponAmount(Number(e.target.value))}
                className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              />
            </div>
            <button
              type="button"
              disabled={offers.length === 0}
              onClick={async () => {
                const res = await couponMut.mutateAsync({
                  offerId: couponOfferId || offers[0].id,
                  couponCode,
                  amountUsd: couponAmount,
                });
                pushToast({
                  title: "Coupon conversion logged",
                  detail: `$${res.event.amountUsd} (${couponCode})`,
                  tone: "emerald",
                });
              }}
              className="h-7 px-3 rounded-xs border border-[#F59E0B]/50 text-[#F59E0B] font-semibold inline-flex items-center gap-1"
            >
              <Ticket className="w-3 h-3" />
              <span>Record Coupon Redeem</span>
            </button>
          </div>

          {/* Layer 3 */}
          <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[10px] uppercase text-sky-400">
              Layer 3 · Network CSV Reconciler
            </div>
            <input
              value={csvNetwork}
              onChange={(e) => setCsvNetwork(e.target.value)}
              placeholder="Network (partnerstack, amazon, tiktok_shop)"
              className="w-full h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-2 font-mono text-[11px] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await csvMut.mutateAsync({
                  network: csvNetwork,
                  csvText,
                  defaultOfferId: offers[0]?.id,
                });
                pushToast({
                  title: "CSV Reconciled",
                  detail: `${res.imported} imported · ${res.skippedDuplicates} duplicates skipped`,
                  tone: "emerald",
                });
              }}
              className="h-7 px-3 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold inline-flex items-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>Import &amp; Deduplicate CSV</span>
            </button>
          </div>
        </section>
      </div>

      {/* Live Attribution Ledger */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Immutable SQLite Attribution Events Ledger"
          detail={summary ? `${summary.clicks} clicks · ${summary.conversions} conv · $${summary.netRevenueUsd.toFixed(2)}` : "Live events"}
          rightSlot={<DataExportButton entity="attribution_events" label="Attribution" />}
        />
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-[10px] text-slate-500 border-b border-[#DCE2EC] dark:border-[#252C3B]">
              <tr>
                <th className="py-1.5 pr-3">TIME</th>
                <th className="py-1.5 pr-3">EVENT</th>
                <th className="py-1.5 pr-3">PLATFORM</th>
                <th className="py-1.5 pr-3">SUB-ID</th>
                <th className="py-1.5 text-right">AMOUNT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6] dark:divide-[#1E2433]">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-1.5 pr-3 text-slate-500">{ev.occurredAt.slice(0, 19)}</td>
                  <td className="py-1.5 pr-3 font-semibold">{ev.eventType}</td>
                  <td className="py-1.5 pr-3">{ev.platform || "—"}</td>
                  <td className="py-1.5 pr-3 text-slate-400 truncate max-w-[200px]">
                    {ev.subIdRaw || "—"}
                  </td>
                  <td
                    className={`py-1.5 text-right font-bold ${
                      ev.amountUsd < 0
                        ? "text-[#E1392B]"
                        : ev.amountUsd > 0
                          ? "text-[#10B981]"
                          : "text-slate-400"
                    }`}
                  >
                    {ev.amountUsd !== 0 ? `$${ev.amountUsd.toFixed(2)}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
