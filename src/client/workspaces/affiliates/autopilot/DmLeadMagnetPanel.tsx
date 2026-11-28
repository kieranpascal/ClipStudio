import { ExternalLink, FileText, MessageSquare, Plus, Send, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AffiliateOfferRecord, DmSimulationResult, LeadMagnetFormat } from "../../../../shared/types";
import {
  useCreateDmTriggerMutation,
  useDeleteDmTriggerMutation,
  useDeleteLeadMagnetMutation,
  useDmTriggersQuery,
  useGenerateLeadMagnetMutation,
  useLeadMagnetsQuery,
  useSimulateDmCommentMutation,
} from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";
import { DmVariantBanditPicker } from "./DmVariantBanditPicker";

export function DmLeadMagnetPanel({ offers }: { offers: AffiliateOfferRecord[] }) {
  const { pushToast } = useUiStore();
  const dmQuery = useDmTriggersQuery();
  const lmQuery = useLeadMagnetsQuery();
  const createTrigger = useCreateDmTriggerMutation();
  const deleteTrigger = useDeleteDmTriggerMutation();
  const simDm = useSimulateDmCommentMutation();
  const genLm = useGenerateLeadMagnetMutation();
  const deleteLm = useDeleteLeadMagnetMutation();

  const [keyword, setKeyword] = useState("KIT");
  const [matchMode, setMatchMode] = useState<"contains" | "exact">("contains");
  const [offerId, setOfferId] = useState(offers[0]?.id || "");
  const [openingMsg, setOpeningMsg] = useState("Hey {handle}! Here is the exact creator stack");
  const [simComment, setSimComment] = useState("Drop the KIT link please!");
  const [simGeo, setSimGeo] = useState("US");
  const [simDevice, setSimDevice] = useState<"mobile" | "desktop">("mobile");
  const [simResult, setSimResult] = useState<DmSimulationResult | null>(null);

  const [lmTitle, setLmTitle] = useState("");
  const [lmFormat, setLmFormat] = useState<LeadMagnetFormat>("cheat_sheet");

  const triggers = dmQuery.data?.triggers || [];
  const perf = dmQuery.data?.performance;
  const magnets = lmQuery.data?.leadMagnets || [];

  async function handleCreateTrigger(e: FormEvent) {
    e.preventDefault();
    const res = await createTrigger.mutateAsync({
      keyword,
      matchMode,
      linkedOfferId: offerId || offers[0]?.id || null,
      dmOpeningMessage: openingMsg,
    });
    pushToast({
      title: `DM Trigger "${res.trigger.keyword}" Created`,
      detail: "Ready for comment matching & attribution.",
      tone: "emerald",
    });
  }

  return (
    <div className="space-y-4">
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Comment-to-DM Trigger Engine & Simulator"
          detail={
            perf
              ? `DM CTR ${perf.dmCtrPct}% vs Bio ${perf.linkInBioCtrPct}% (+${perf.dmVsBioLiftPct}% lift) · ${perf.totalDmMatches} matches`
              : "Keyword matcher -> tracked DM reply"
          }
        />

        <form onSubmit={handleCreateTrigger} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            required
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Keyword (KIT)"
            className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={matchMode}
            onChange={(e) => setMatchMode(e.target.value as "contains" | "exact")}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="contains">Contains</option>
            <option value="exact">Exact</option>
          </select>
          <select
            value={offerId || offers[0]?.id || ""}
            onChange={(e) => setOfferId(e.target.value)}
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
            disabled={createTrigger.isPending}
            className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Trigger</span>
          </button>
          <input
            required
            value={openingMsg}
            onChange={(e) => setOpeningMsg(e.target.value)}
            placeholder="Opening DM script ({handle})"
            className="sm:col-span-4 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </form>

        <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs">
          <div className="font-mono text-[10px] text-[#10B981] font-semibold">
            LIVE COMMENT SIMULATOR (LOGS ATTRIBUTION)
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={simComment}
              onChange={(e) => setSimComment(e.target.value)}
              placeholder='Simulate comment e.g. "Drop the KIT please!"'
              className="flex-1 min-w-[160px] h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              aria-label="Simulator geo country"
              value={simGeo}
              onChange={(e) => setSimGeo(e.target.value.toUpperCase())}
              maxLength={2}
              className="w-12 h-8 px-2 font-mono uppercase rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <select
              aria-label="Simulator device type"
              value={simDevice}
              onChange={(e) => setSimDevice(e.target.value as "mobile" | "desktop")}
              className="h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            >
              <option value="mobile">mobile</option>
              <option value="desktop">desktop</option>
            </select>
            <button
              type="button"
              disabled={simDm.isPending}
              onClick={async () => {
                const res = await simDm.mutateAsync({
                  commentText: simComment,
                  authorHandle: "@viewer_demo",
                  platform: "Instagram Reels",
                  geoCountry: simGeo,
                  deviceType: simDevice,
                });
                setSimResult(res);
                pushToast({
                  title: res.matched ? `Matched "${res.trigger?.keyword}"` : "No Trigger Matched",
                  detail: res.personalizedDmReply || "Try adding a trigger matching that keyword.",
                  tone: res.matched ? "emerald" : "amber",
                });
              }}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>Simulate</span>
            </button>
          </div>
          {simResult?.matched && (
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#10B981]/40 font-mono text-[11px] space-y-1">
              <div className="text-[#10B981]">DM SENT: {simResult.personalizedDmReply}</div>
              <div className="text-slate-500">
                Event: {simResult.attributionEventId}
                {simResult.selectedVariant ? ` · Variant: ${simResult.selectedVariant.label} (${simResult.contextKey})` : ""}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto">
          {triggers.map((t) => (
            <div
              key={t.id}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-mono font-bold flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-[#E1392B]" />
                  <span>{t.keyword}</span>
                  <span className="text-[10px] text-slate-500">({t.matchMode})</span>
                  <span className="text-[10px] text-[#10B981]">{t.triggerCount} hits</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{t.dmOpeningMessage}</div>
              </div>
              <button
                type="button"
                aria-label={`Delete trigger ${t.keyword}`}
                onClick={() => void deleteTrigger.mutateAsync(t.id)}
                className="h-7 w-7 rounded-xs text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Instant Micro Lead-Magnet Studio (/lm/:slug)"
          detail="Branded Cheat Sheets, Checklists & 7-Day Blueprints attachable to /lp"
        />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            value={lmTitle}
            onChange={(e) => setLmTitle(e.target.value)}
            placeholder="Title (optional auto-name)"
            className="sm:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={lmFormat}
            onChange={(e) => setLmFormat(e.target.value as LeadMagnetFormat)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="cheat_sheet">Cheat Sheet</option>
            <option value="checklist">Checklist</option>
            <option value="blueprint_7d">7-Day Blueprint</option>
          </select>
          <button
            type="button"
            disabled={genLm.isPending}
            onClick={async () => {
              const res = await genLm.mutateAsync({
                title: lmTitle.trim() || undefined,
                format: lmFormat,
                linkedOfferId: offerId || offers[0]?.id || null,
              });
              setLmTitle("");
              pushToast({
                title: "Micro Lead Magnet Generated",
                detail: `/lm/${res.magnet.slug}`,
                tone: "emerald",
              });
            }}
            className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center justify-center gap-1"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Generate /lm</span>
          </button>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto">
          {magnets.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{m.title}</div>
                <div className="font-mono text-[10px] text-slate-500">
                  /lm/{m.slug} · {m.format} · {m.sections.length} sections · {m.viewsCount} views
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={`/lm/${m.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] inline-flex items-center gap-1 text-[11px] font-semibold hover:border-[#10B981]"
                >
                  <span>Open /lm</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  aria-label={`Delete lead magnet ${m.slug}`}
                  onClick={() => void deleteLm.mutateAsync(m.id)}
                  className="h-7 w-7 rounded-xs text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
    <DmVariantBanditPicker triggers={triggers} magnets={magnets} />
    </div>
  );
}
