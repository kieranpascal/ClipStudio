import { Copy, ExternalLink, Plus, Power, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  AffiliateOfferRecord,
  EmailSequenceRecord,
  LandingPageRecord,
  PostOptInMonetizationSlot,
} from "../../../shared/types";
import {
  useCreateLandingPageMutation,
  useDeleteLandingPageMutation,
  useLandingPagesQuery,
  useUpdateLandingPageMutation,
} from "../../api/funnels";
import { useFunnelCloneStackMutation } from "../../api/phase9aRevenue";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function BridgePagesSubView({
  offers,
  sequences,
}: {
  offers: AffiliateOfferRecord[];
  sequences: EmailSequenceRecord[];
}) {
  const { pushToast } = useUiStore();
  const pagesQuery = useLandingPagesQuery();
  const createMut = useCreateLandingPageMutation();
  const updateMut = useUpdateLandingPageMutation();
  const deleteMut = useDeleteLandingPageMutation();
  const cloneStackMut = useFunnelCloneStackMutation();
  const [attachBanditOnClone, setAttachBanditOnClone] = useState(true);

  const pages = pagesQuery.data?.pages || [];
  const [selectedId, setSelectedId] = useState<string>("");
  const [showForm, setShowForm] = useState(false);

  const [slug, setSlug] = useState("");
  const [headline, setHeadline] = useState("");
  const [subheadline, setSubheadline] = useState(
    "Enter your email to get the free template + instant partner bonus link."
  );
  const [leadMagnetTitle, setLeadMagnetTitle] = useState("");
  const [ctaButtonText, setCtaButtonText] = useState("Send Me The Free Kit");
  const [linkedOfferId, setLinkedOfferId] = useState(offers[0]?.id || "");
  const [linkedSequenceId, setLinkedSequenceId] = useState(sequences[0]?.id || "");
  const [disclosureText, setDisclosureText] = useState(
    "Affiliate Disclosure (#ad): We may earn a commission from partner links on this page."
  );
  const [slotEnabled, setSlotEnabled] = useState(true);
  const [slotProvider, setSlotProvider] = useState<"beehiiv" | "sparkloop" | "upsell">("beehiiv");
  const [slotHeadline, setSlotHeadline] = useState("Recommended Creator Dispatch (+$2.50 CPA)");
  const [slotTargetUrl, setSlotTargetUrl] = useState("https://example.com/beehiiv-rec");

  const activePreview: LandingPageRecord | null =
    pages.find((p) => p.id === selectedId) || pages[0] || null;
  const previewSlot = activePreview?.postOptinSlot as PostOptInMonetizationSlot | null;
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await createMut.mutateAsync({
        slug: slug || headline,
        headline,
        subheadline,
        leadMagnetTitle,
        ctaButtonText,
        linkedOfferId: linkedOfferId || null,
        linkedSequenceId: linkedSequenceId || null,
        disclosureText,
        postOptinSlot: slotEnabled
          ? {
              enabled: true,
              provider: slotProvider,
              headline: slotHeadline,
              description: "Instant partner recommendation shown right after email capture.",
              ctaLabel: "Claim Bonus",
              targetUrl: slotTargetUrl,
              estCpaUsd: 2.5,
            }
          : null,
      });
      setSelectedId(res.page.id);
      pushToast({ title: "Bridge page published", detail: `/lp/${res.page.slug}`, tone: "emerald" });
      setSlug("");
      setHeadline("");
      setLeadMagnetTitle("");
      setShowForm(false);
    } catch (err) {
      pushToast({
        title: "Failed to create bridge page",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <section className="xl:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Hosted Bridge Pages (/lp/:slug) & Post-Opt-In Slot"
          detail="Mobile-first opt-in pages with FTC/ASA disclosure + Beehiiv/SparkLoop/Upsell card"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachBanditOnClone}
                  onChange={(e) => setAttachBanditOnClone(e.target.checked)}
                  className="accent-[#E1392B]"
                />
                <span>Attach Bandit on Clone</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showForm ? "Cancel" : "New /lp Page"}</span>
              </button>
            </div>
          }
        />

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
          >
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="slug (e.g., retention-kit)"
              className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              required
              value={leadMagnetTitle}
              onChange={(e) => setLeadMagnetTitle(e.target.value)}
              placeholder="Lead Magnet Title"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={ctaButtonText}
              onChange={(e) => setCtaButtonText(e.target.value)}
              placeholder="CTA Button Copy"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              value={subheadline}
              onChange={(e) => setSubheadline(e.target.value)}
              placeholder="Subheadline"
              className="sm:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <select
              value={linkedOfferId}
              onChange={(e) => setLinkedOfferId(e.target.value)}
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            >
              <option value="">No redirect offer</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  Offer: {o.partnerName}
                </option>
              ))}
            </select>
            <select
              value={linkedSequenceId}
              onChange={(e) => setLinkedSequenceId(e.target.value)}
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            >
              <option value="">No email sequence</option>
              {sequences.map((s) => (
                <option key={s.id} value={s.id}>
                  Drip: {s.name}
                </option>
              ))}
            </select>
            <input
              value={disclosureText}
              onChange={(e) => setDisclosureText(e.target.value)}
              placeholder="FTC / UK ASA Disclosure"
              className="sm:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />

            <div className="sm:col-span-2 p-2.5 rounded-xs border border-[#10B981]/30 bg-[#10B981]/5 space-y-2">
              <label className="flex items-center gap-2 font-semibold text-[#10B981]">
                <input
                  type="checkbox"
                  checked={slotEnabled}
                  onChange={(e) => setSlotEnabled(e.target.checked)}
                />
                <span>Enable Post-Opt-In Instant Monetization Card</span>
              </label>
              {slotEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={slotProvider}
                    onChange={(e) => setSlotProvider(e.target.value as typeof slotProvider)}
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  >
                    <option value="beehiiv">Beehiiv Boost</option>
                    <option value="sparkloop">SparkLoop Partner</option>
                    <option value="upsell">Micro-Offer Upsell</option>
                  </select>
                  <input
                    value={slotHeadline}
                    onChange={(e) => setSlotHeadline(e.target.value)}
                    placeholder="Slot headline"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                  <input
                    type="url"
                    value={slotTargetUrl}
                    onChange={(e) => setSlotTargetUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={createMut.isPending}
              className="sm:col-span-2 h-8 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold"
            >
              {createMut.isPending ? "Saving..." : "Publish Bridge Page"}
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {pages.map((page) => {
            const optRate =
              page.viewsCount && page.viewsCount > 0
                ? (((page.optinsCount || 0) / page.viewsCount) * 100).toFixed(1)
                : "0.0";
            return (
              <div
                key={page.id}
                onClick={() => setSelectedId(page.id)}
                className={`p-3 rounded-xs border cursor-pointer space-y-1.5 ${
                  activePreview?.id === page.id
                    ? "border-[#E1392B] bg-[#E1392B]/[0.05]"
                    : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] text-slate-500">
                      /lp/{page.slug} ·{" "}
                      <span className={page.active ? "text-[#10B981]" : "text-slate-400"}>
                        {page.active ? "ACTIVE" : "PAUSED"}
                      </span>
                    </div>
                    <div className="text-xs font-bold truncate">{page.headline}</div>
                  </div>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <a
                      href={`${origin}/lp/${page.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-mono inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </a>
                    <button
                      type="button"
                      disabled={cloneStackMut.isPending}
                      onClick={async () => {
                        const res = await cloneStackMut.mutateAsync({
                          sourceLandingPageId: page.id,
                          cloneCloakedLink: true,
                          attachExperiment: attachBanditOnClone,
                        });
                        setSelectedId(res.clonedLandingPage.id);
                        pushToast({
                          title: `Cloned Funnel Stack /lp/${res.clonedLandingPage.slug}`,
                          detail: `${res.clonedCloakedLink ? `/go/${res.clonedCloakedLink.slug} · ` : ""}${res.experiment ? `Bandit: ${res.experiment.name}` : "Ready"}`,
                          tone: "emerald",
                        });
                      }}
                      className="h-7 px-2 rounded-xs border border-[#10B981]/50 text-emerald-700 dark:text-[#10B981] text-[11px] font-mono inline-flex items-center gap-1"
                      title="1-Click Clone /lp + /go Stack"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Clone Stack</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateMut.mutateAsync({
                          id: page.id,
                          patch: { active: !page.active },
                        })
                      }
                      className="h-7 w-7 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center justify-center"
                      title="Toggle active"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteMut.mutateAsync(page.id)}
                      className="h-7 w-7 rounded-xs text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {page.viewsCount || 0} views · {page.optinsCount || 0} opt-ins ({optRate}%)
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <aside className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Mobile Bridge Preview"
          detail={activePreview ? `/lp/${activePreview.slug}` : "Select page"}
        />
        {activePreview ? (
          <div className="max-w-xs mx-auto p-5 rounded-md border border-[#252C3B] bg-[#0B0E14] text-[#F8FAFC] space-y-3 text-center">
            <div className="font-mono text-[10px] text-[#10B981]">/lp/{activePreview.slug}</div>
            <h4 className="font-display text-base font-bold">{activePreview.headline}</h4>
            {activePreview.subheadline && (
              <p className="text-xs text-slate-400">{activePreview.subheadline}</p>
            )}
            <div className="p-2.5 rounded-xs border border-[#252C3B] bg-[#151922] text-xs font-semibold">
              {activePreview.leadMagnetTitle}
            </div>
            <div className="h-8 px-3 rounded-xs border border-[#252C3B] bg-[#151922] text-xs text-slate-500 flex items-center">
              you@example.com
            </div>
            <div className="h-8 rounded-xs bg-[#E1392B] text-white text-xs font-bold flex items-center justify-center">
              {activePreview.ctaButtonText}
            </div>
            {previewSlot?.enabled && (
              <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/10 text-left text-[11px]">
                <div className="font-mono text-[10px] text-[#10B981] uppercase">
                  Post-Opt-In · {previewSlot.provider}
                </div>
                <div className="font-semibold">{previewSlot.headline}</div>
              </div>
            )}
            <div className="pt-2 border-t border-[#252C3B] text-[10px] text-slate-400">
              {activePreview.disclosureText}
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-slate-500">No bridge pages yet.</div>
        )}
      </aside>
    </div>
  );
}
