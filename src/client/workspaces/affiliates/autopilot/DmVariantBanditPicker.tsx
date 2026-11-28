import { FlaskConical, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { DmTriggerRecord, LeadMagnetRecord } from "../../../../shared/types";
import {
  useCreateDmTriggerVariantMutation,
  useDeleteDmTriggerVariantMutation,
  useDmTriggerVariantsQuery,
  useLeadMagnetAnalyticsQuery,
  useRecordDmVariantConversionMutation,
  useUpdateLeadMagnetSplitTestMutation,
} from "../../../api/conversionApex";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";

export function DmVariantBanditPicker({
  triggers,
  magnets,
}: {
  triggers: DmTriggerRecord[];
  magnets: LeadMagnetRecord[];
}) {
  const { pushToast } = useUiStore();
  const [selectedTriggerId, setSelectedTriggerId] = useState("");
  const activeTriggerId = selectedTriggerId || triggers[0]?.id || "";
  const variantsQuery = useDmTriggerVariantsQuery(activeTriggerId);
  const createVariantMut = useCreateDmTriggerVariantMutation();
  const deleteVariantMut = useDeleteDmTriggerVariantMutation();
  const recordConvMut = useRecordDmVariantConversionMutation();

  const [label, setLabel] = useState("Proof + Direct /lm");
  const [dmBody, setDmBody] = useState("Hey {handle}! Grab the verified creator stack checklist here");
  const [ctaPath, setCtaPath] = useState("");

  const [selectedMagnetId, setSelectedMagnetId] = useState("");
  const activeMagnet = magnets.find((m) => m.id === selectedMagnetId) || magnets[0] || null;
  const [headlineB, setHeadlineB] = useState("");
  const [ctaB, setCtaB] = useState("");
  const updateSplitMut = useUpdateLeadMagnetSplitTestMutation();
  const lmAnalyticsQuery = useLeadMagnetAnalyticsQuery();

  const variants = variantsQuery.data?.variants || [];
  const slices = variantsQuery.data?.contextualSlices || [];
  const lmItem = lmAnalyticsQuery.data?.items.find((i) => i.id === activeMagnet?.id);

  async function handleAddVariant(e: FormEvent) {
    e.preventDefault();
    if (!activeTriggerId) return;
    try {
      const res = await createVariantMut.mutateAsync({
        triggerId: activeTriggerId,
        label: label.trim(),
        dmMessageBody: dmBody.trim(),
        ctaPath: ctaPath.trim() || null,
      });
      pushToast({
        title: `DM Variant "${res.variant.label}" Added`,
        detail: "Contextual Bandit will route comments across active variants.",
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Variant Rejected",
        detail: err instanceof Error ? err.message : "Validation failed",
        tone: "crimson",
      });
    }
  }

  async function handleSaveLmSplit(e: FormEvent) {
    e.preventDefault();
    if (!activeMagnet) return;
    await updateSplitMut.mutateAsync({
      id: activeMagnet.id,
      headlineVariantB: headlineB.trim() || activeMagnet.headlineVariantB || `${activeMagnet.title} (2026 Fast-Track)`,
      ctaVariantB: ctaB.trim() || activeMagnet.ctaVariantB || `Claim Verified ${activeMagnet.ctaHeadline}`,
    });
    pushToast({
      title: `/lm/${activeMagnet.slug} Split-Test Enabled`,
      detail: "Variant A vs B tracking active via lm_view & lm_cta_click.",
      tone: "emerald",
    });
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="DM Variant Contextual Bandit Picker (Platform × Geo × Device)"
          detail="Multi-variant DM script testing via hierarchical Thompson Sampling"
          rightSlot={
            triggers.length > 0 && (
              <select
                aria-label="Select DM trigger for variants"
                value={activeTriggerId}
                onChange={(e) => setSelectedTriggerId(e.target.value)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[11px]"
              >
                {triggers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.keyword} ({t.triggerCount} hits)
                  </option>
                ))}
              </select>
            )
          }
        />

        <form onSubmit={handleAddVariant} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <input
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Variant Label"
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={ctaPath}
            onChange={(e) => setCtaPath(e.target.value)}
            placeholder="Optional /lp/... or /go/..."
            className="h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={!activeTriggerId || createVariantMut.isPending}
            className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add DM Variant</span>
          </button>
          <input
            required
            value={dmBody}
            onChange={(e) => setDmBody(e.target.value)}
            placeholder="Variant DM Reply Script ({handle})"
            className="sm:col-span-3 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </form>

        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {variants.map((v) => (
            <div
              key={v.id}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold flex items-center gap-2">
                  <Sparkles className="w-3 h-3 text-[#10B981]" />
                  <span>{v.label}</span>
                  <span className="font-mono text-[10px] text-[#10B981]">
                    {v.exposures} exp · {v.conversions} conv ({v.conversionRatePct}%) · ${v.revenueUsd.toFixed(2)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{v.dmMessageBody}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void recordConvMut.mutateAsync({
                      triggerId: activeTriggerId,
                      variantId: v.id,
                      revenueUsd: 29,
                      platform: "Instagram Reels",
                      geoCountry: "US",
                      deviceType: "mobile",
                    })
                  }
                  className="h-7 px-2 rounded-xs border border-[#10B981]/50 text-[#10B981] font-mono text-[10px]"
                >
                  +Conv ($29)
                </button>
                <button
                  type="button"
                  aria-label={`Delete DM variant ${v.label}`}
                  onClick={() =>
                    void deleteVariantMut.mutateAsync({
                      triggerId: activeTriggerId,
                      variantId: v.id,
                    })
                  }
                  className="h-7 w-7 text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {variants.length === 0 && (
            <div className="text-[11px] font-mono text-slate-500">
              No DM variants added yet — trigger uses its base script until 2+ variants are added.
            </div>
          )}
        </div>

        {slices.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {slices.slice(0, 6).map((s) => (
              <span
                key={`${s.contextKey}_${s.armId}`}
                className="px-2 py-0.5 rounded-xs border border-[#252C3B] bg-[#0B0E14] font-mono text-[10px] text-slate-300"
              >
                {s.contextKey} → {s.variantLabel} ({s.exposures}e/{s.conversions}c · {s.fallbackState})
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="/lm Lead Magnet Headline & CTA Split-Test Lab"
          detail={
            lmItem
              ? `${lmItem.views} views · ${lmItem.ctaClicks} CTA clicks (${lmItem.ctaCtrPct}% CTR) · Var B Lift ${lmItem.variantBLiftPct >= 0 ? "+" : ""}${lmItem.variantBLiftPct}%`
              : "Configure Variant B headline & CTA to track /lm -> /go conversion lift"
          }
          rightSlot={
            magnets.length > 0 && (
              <select
                aria-label="Select Lead Magnet for split test"
                value={activeMagnet?.id || ""}
                onChange={(e) => setSelectedMagnetId(e.target.value)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[11px]"
              >
                {magnets.map((m) => (
                  <option key={m.id} value={m.id}>
                    /lm/{m.slug}
                  </option>
                ))}
              </select>
            )
          }
        />

        <form onSubmit={handleSaveLmSplit} className="space-y-2 text-xs">
          <input
            value={headlineB}
            onChange={(e) => setHeadlineB(e.target.value)}
            placeholder={
              activeMagnet?.headlineVariantB || "Variant B Headline (e.g., 2026 Verified AI Stack Cheat Sheet)"
            }
            className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <div className="flex gap-2">
            <input
              value={ctaB}
              onChange={(e) => setCtaB(e.target.value)}
              placeholder={
                activeMagnet?.ctaVariantB || "Variant B CTA Headline (e.g., Unlock Free Trial + Bonus Kit)"
              }
              className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <button
              type="submit"
              disabled={!activeMagnet || updateSplitMut.isPending}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center gap-1"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Save /lm Split-Test</span>
            </button>
          </div>
        </form>

        {lmItem && (
          <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] text-slate-500">VARIANT A</div>
              <div className="font-bold">
                {lmItem.variantAViews}v / {lmItem.variantAClicks}c ({lmItem.variantACtrPct}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] text-slate-500">VARIANT B</div>
              <div className="font-bold text-[#10B981]">
                {lmItem.variantBViews}v / {lmItem.variantBClicks}c ({lmItem.variantBCtrPct}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] text-slate-500">/LM → /GO CLICKS</div>
              <div className="font-bold">
                {lmItem.goClicks} clicks · {lmItem.conversions} conv
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
