import {
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ClipRecord,
  ComplianceCheckResult,
  HookGradeResult,
  TrialReelHookVariant,
} from "../../../shared/types";
import {
  useApplyDisclosureMutation,
  useComplianceCheckMutation,
  useGradeHookMutation,
  useTrialReelHooksMutation,
} from "../../api/studio";
import { useSmartCtaMutation } from "../../api/phase9aRevenue";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { PersonaPanelCard } from "./PersonaPanelCard";
import { PsychoacousticAuditCard } from "./PsychoacousticAuditCard";

export function CutInspectorHooksPanel({ clip }: { clip: ClipRecord }) {
  const [targetPlatform, setTargetPlatform] = useState(clip.sourcePlatform || "YouTube Shorts");
  const [durationMode, setDurationMode] = useState<"shorts_rapid_25_58" | "tiktok_rewards_65_90">(
    clip.durationSec >= 60 ? "tiktok_rewards_65_90" : "shorts_rapid_25_58"
  );
  const [audioRoyaltyFree, setAudioRoyaltyFree] = useState(false);

  const { applyDraftChange } = useStudioStore();
  const { pushToast } = useUiStore();
  const gradeHook = useGradeHookMutation();
  const trialHooks = useTrialReelHooksMutation();
  const complianceCheck = useComplianceCheckMutation();
  const applyDisclosure = useApplyDisclosureMutation();
  const smartCtaMut = useSmartCtaMutation();
  const seoMeta = (clip.seo || {}) as Record<string, unknown>;
  const smartCtaInfo = (seoMeta.smartCta || null) as { ctaCopy?: string; pinnedCommentText?: string } | null;

  const hookGrade = clip.hookGrade as unknown as HookGradeResult | null;
  const trialVariants = (
    Array.isArray(clip.hookVariants) ? clip.hookVariants : []
  ) as TrialReelHookVariant[];
  const compliance = clip.complianceFlags as unknown as ComplianceCheckResult | null;

  async function handleGradeHook() {
    const res = await gradeHook.mutateAsync(clip.id);
    pushToast({
      title: `Hook Graded: ${res.overallScore}/100`,
      detail: res.grade.verdict,
      tone: res.overallScore >= 80 ? "emerald" : "amber",
    });
  }

  async function handleTrialHooks() {
    const res = await trialHooks.mutateAsync(clip.id);
    pushToast({
      title: `Generated ${res.variants.length} Trial Reel Variants`,
      detail: `Group ${res.trialReelGroupId} (visually & audio-distinct)`,
      tone: "emerald",
    });
  }

  async function handleRunCompliance() {
    const res = await complianceCheck.mutateAsync({
      clipId: clip.id,
      targetPlatform,
      durationTargetMode: durationMode,
      audioRoyaltyFreeVerified: audioRoyaltyFree,
    });
    pushToast({
      title: `Compliance Pre-Flight: ${res.compliance.score}/100`,
      detail: res.compliance.passed
        ? "All platform compliance checks passed."
        : "Action needed — review flagged policy checks below.",
      tone: res.compliance.passed ? "emerald" : "amber",
    });
  }

  async function handleApplyDisclosure(jurisdiction: "UK" | "US") {
    const res = await applyDisclosure.mutateAsync({ clipId: clip.id, jurisdiction });
    applyDraftChange((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        disclosureOverlayEnabled: true,
        disclosureOverlayText: res.compliance.disclosureRecommendedText,
      },
    }));
    pushToast({
      title: `${jurisdiction} #ad Disclosure Applied`,
      detail: `Compliance score updated to ${res.compliance.score}/100`,
      tone: "emerald",
    });
  }

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Hook Grader */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
              0–3S HOOK &amp; STORY ARC GRADER
            </div>
            <div className="font-display text-sm font-bold">
              {hookGrade?.overallScore ? `Score: ${hookGrade.overallScore}/100` : "Not Graded Yet"}
            </div>
          </div>
          <button
            type="button"
            disabled={gradeHook.isPending}
            onClick={handleGradeHook}
            className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {gradeHook.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Grade Hook</span>
          </button>
        </div>

        {hookGrade && typeof hookGrade.overallScore === "number" && (
          <>
            <div className="grid grid-cols-4 gap-2 font-mono text-[10px] tabular-nums">
              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                <div className="text-slate-500">CURIOSITY</div>
                <div className="font-bold text-sm">{hookGrade.curiosityScore ?? "—"}</div>
              </div>
              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                <div className="text-slate-500">STORY ARC</div>
                <div className="font-bold text-sm">{hookGrade.storyArcScore ?? "—"}</div>
              </div>
              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                <div className="text-slate-500">PACING</div>
                <div className="font-bold text-sm">{hookGrade.pacingScore ?? "—"}</div>
              </div>
              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                <div className="text-slate-500">CAPTIONS</div>
                <div className="font-bold text-sm">{hookGrade.captionScore ?? "—"}</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {hookGrade.fixSummary || hookGrade.verdict || "Hook telemetry graded."}
            </p>
            {Array.isArray(hookGrade.retentionCurve) && hookGrade.retentionCurve.length > 0 && (
              <div className="h-24 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={hookGrade.retentionCurve}>
                    <XAxis dataKey="sec" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                    <YAxis domain={[30, 100]} hide />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="retentionPct"
                      stroke="#E1392B"
                      fill="#E1392B"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </section>

      {/* 2. Instagram Trial Reels 3-Hook Generator */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-sky-500 font-semibold">
              IG TRIAL REELS · 3 VISUALLY &amp; AUDIO-DISTINCT HOOKS
            </div>
            <div className="text-[11px] text-slate-500">
              Bypass text-only duplicate suppression with distinct visual framing + audio cues.
            </div>
          </div>
          <button
            type="button"
            disabled={trialHooks.isPending}
            onClick={handleTrialHooks}
            className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-[#E1392B] font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            {trialHooks.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-[#E1392B]" />
            )}
            <span>Generate 3 Hooks</span>
          </button>
        </div>

        <div className="space-y-2">
          {trialVariants.map((v, idx) => (
            <div
              key={v.id || idx}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-1"
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-[#E1392B]">{v.label || `Variant ${idx + 1}`}</span>
                <span className="text-[#10B981]">{v.predictedHoldLift}</span>
              </div>
              {v.bannerText && (
                <div className="font-display font-bold text-xs">{v.bannerText}</div>
              )}
              {v.spokenHookFirst3s && (
                <div className="text-[11px] text-slate-700 dark:text-slate-200">
                  VO (0–3s): &ldquo;{v.spokenHookFirst3s}&rdquo;
                </div>
              )}
              <div className="text-[10px] text-slate-500">
                Visual: {v.visualCue || v.openingFraming} · Audio: {v.audioCue}
              </div>
              {v.bannerText && (
                <button
                  type="button"
                  onClick={() =>
                    applyDraftChange((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, hookBannerText: v.bannerText },
                    }))
                  }
                  className="text-[10px] font-mono text-[#E1392B] hover:underline"
                >
                  Apply Banner to Program Stage →
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Pre-Publish Compliance Guard */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] text-[#10B981] font-semibold">
            PRE-PUBLISH COMPLIANCE GUARD (UK ASA / US FTC / CONTENT ID)
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyDisclosure("UK")}
              className="h-7 px-2 rounded-xs bg-[#10B981]/15 text-[#10B981] font-mono text-[10px] font-semibold hover:bg-[#10B981]/25"
            >
              +1-Click #ad Disclosure
            </button>
            <button
              type="button"
              disabled={complianceCheck.isPending}
              onClick={handleRunCompliance}
              className="h-7 px-2.5 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B1120] font-semibold text-[11px]"
            >
              Run Pre-Flight
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={targetPlatform}
            onChange={(e) => setTargetPlatform(e.target.value)}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px]"
          >
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <select
            value={durationMode}
            onChange={(e) => setDurationMode(e.target.value as typeof durationMode)}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px]"
          >
            <option value="shorts_rapid_25_58">25–58s Rapid Shorts</option>
            <option value="tiktok_rewards_65_90">65–90s TikTok Rewards</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-[11px] px-2">
            <input
              type="checkbox"
              checked={audioRoyaltyFree}
              onChange={(e) => setAudioRoyaltyFree(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span>Royalty-free audio verified</span>
          </label>
        </div>

        {compliance && Array.isArray(compliance.checks) && (
          <div className="space-y-1.5">
            {compliance.checks.map((chk) => (
              <div
                key={chk.id}
                className="flex items-start gap-2 p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]"
              >
                {chk.status === "pass" ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                ) : chk.status === "warn" ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E1392B] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[11px]">{chk.label}</div>
                  <div className="text-[10px] text-slate-500">{chk.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Smart CTA & Native Commerce Tag Auto-Injector */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-emerald-700 dark:text-[#10B981] font-semibold">
              SMART CTA &amp; NATIVE COMMERCE TAG INJECTOR
            </div>
            <div className="text-[11px] text-slate-500">
              Auto-matches niche/script to top-EPC /go or /lp slug + Amazon ASIN / TikTok Shop SKU.
            </div>
          </div>
          <button
            type="button"
            disabled={smartCtaMut.isPending}
            onClick={async () => {
              const res = await smartCtaMut.mutateAsync({ clipId: clip.id });
              pushToast({
                title: `Smart CTA Injected (${res.matchedOffer.partnerName})`,
                detail: res.ctaCopy,
                tone: "emerald",
              });
            }}
            className="h-7 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[11px] inline-flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            <span>{smartCtaMut.isPending ? "Matching..." : "Auto-Inject Smart CTA"}</span>
          </button>
        </div>

        {smartCtaInfo?.ctaCopy && (
          <div className="p-2.5 rounded-xs border border-[#10B981]/30 bg-white dark:bg-[#151922] space-y-1 text-[11px]">
            <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">{smartCtaInfo.ctaCopy}</div>
            <div className="font-mono text-[10px] text-slate-500 flex flex-wrap gap-2">
              {Boolean(seoMeta.ctaLinkSlug) && <span>/go/{String(seoMeta.ctaLinkSlug)}</span>}
              {Boolean(seoMeta.bridgePageSlug) && <span>/lp/{String(seoMeta.bridgePageSlug)}</span>}
              {Boolean(seoMeta.amazonAsin) && <span>ASIN:{String(seoMeta.amazonAsin)}</span>}
              {Boolean(seoMeta.tiktokShopSku) && <span>SKU:{String(seoMeta.tiktokShopSku)}</span>}
            </div>
          </div>
        )}
      </section>

      {/* 5. 5-Persona Stress Test + Sends/Reach + EU AI Act Art. 50 */}
      <PersonaPanelCard clip={clip} />

      {/* 6. Phase 10A: FFmpeg Psychoacoustic Dead-Zone & First-Frame Scroll-Stop Audit */}
      <PsychoacousticAuditCard clip={clip} />
    </div>
  );
}
