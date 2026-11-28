import { ArrowRightLeft, Clock, Flame, Loader2, ScanEye, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { CounterClipResult, CrossNicheTransferResponse } from "../../../shared/types";
import {
  useCrossNicheTransferMutation,
  useRivalXrayListQuery,
  useRunRivalXrayMutation,
} from "../../api/apexIntel";
import { useEvMatrixQuery } from "../../api/revenue";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function RivalXrayCrossNichePanel({
  onClipCreated,
}: {
  onClipCreated: (result: CounterClipResult) => void;
}) {
  const { pushToast } = useUiStore();
  const evQuery = useEvMatrixQuery({ limit: 4 });
  const xrayListQuery = useRivalXrayListQuery();
  const xrayMut = useRunRivalXrayMutation();
  const transferMut = useCrossNicheTransferMutation();

  const [handle, setHandle] = useState("@Fireship");
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [sourceUrl, setSourceUrl] = useState("");
  const [notes, setNotes] = useState(
    'Comment "STACK" for our AI checklist, sponsored by Linear, plus recurring SaaS link in bio.'
  );

  const [sourceNiche, setSourceNiche] = useState("finance");
  const [targetNiche, setTargetNiche] = useState("tech-ai");
  const [targetPlatform, setTargetPlatform] = useState("YouTube Shorts");
  const [blueprintText, setBlueprintText] = useState(
    "0-2.5s savings receipt cold open -> 3 rapid stack cuts -> 68% watch-mark /lp checklist CTA (#ad)."
  );
  const [transferResult, setTransferResult] = useState<CrossNicheTransferResponse | null>(null);

  async function handleRunXray(e: FormEvent) {
    e.preventDefault();
    if (!handle.trim() || !notes.trim()) return;
    const res = await xrayMut.mutateAsync({
      competitorHandle: handle.trim(),
      platform,
      sourceUrl: sourceUrl.trim() || undefined,
      transcriptOrNotes: notes.trim(),
    });
    pushToast({
      title: `Rival X-Ray Complete: ${res.profile.competitorHandle}`,
      detail: `${res.profile.monetizationChannels.join(", ")} (${res.profile.detectedDmKeywords.length} DM keywords)`,
      tone: "emerald",
    });
  }

  async function handleTransfer(opts?: { saveToPlaybook?: boolean; createClip?: boolean }) {
    const res = await transferMut.mutateAsync({
      sourceBlueprintText: blueprintText.trim(),
      sourceNiche,
      targetNiche,
      targetPlatform,
      saveToPlaybook: opts?.saveToPlaybook ?? false,
      createClip: opts?.createClip ?? false,
    });
    setTransferResult(res);
    if (res.createdClip) {
      onClipCreated({
        clip: res.createdClip,
        id: res.createdClip.id,
        clipId: res.createdClip.id,
        hookMechanic: res.adaptedHookPattern,
        counterHookBanner: res.adaptedHookPattern.slice(0, 32).toUpperCase(),
        recommendedTemplate: "split-stack",
        weaknessToExploit: res.monetizationBridge,
        pacingNotes: res.adaptedBeatCadence.join(" | "),
        retentionTriggers: res.adaptedBeatCadence,
        breakdown: {
          hookMechanic: res.adaptedHookPattern,
          pacingNotes: res.adaptedBeatCadence.join(" | "),
          retentionTriggers: res.adaptedBeatCadence,
          weaknessToExploit: res.monetizationBridge,
          counterHookBanner: res.adaptedHookPattern.slice(0, 32).toUpperCase(),
          recommendedTemplate: "split-stack",
          suggestedVoicePrompt: res.adaptedHookPattern,
          generatedAt: new Date().toISOString(),
        },
      });
      return;
    }
    pushToast({
      title: opts?.saveToPlaybook
        ? `Cross-Niche Rule Saved (${res.sourceNiche} -> ${res.targetNiche})`
        : `Cross-Niche DNA Ported (${res.sourceNiche} -> ${res.targetNiche})`,
      detail: res.adaptedHookPattern,
      tone: "emerald",
    });
  }

  const profiles = xrayListQuery.data?.profiles || [];
  const topEv = evQuery.data?.plays || [];

  return (
    <div className="space-y-5">
      {/* Compact Opportunity Half-Life Decay Watch */}
      {topEv.length > 0 && (
        <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5">
          <StudioSectionHeader
            zone="telemetry"
            title="Opportunity Half-Life & Decay Clock Watch"
            detail="Penalizes fast-decaying trends whose window closes before production lead time"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {topEv.map((p) => (
              <div
                key={p.playId}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span
                    className={`font-bold inline-flex items-center gap-1 ${
                      p.windowStatus === "expired_skip"
                        ? "text-[#E1392B]"
                        : p.windowStatus === "closing_fast"
                          ? "text-[#F59E0B]"
                          : "text-[#10B981]"
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>{p.windowStatus?.toUpperCase().replace("_", " ")}</span>
                  </span>
                  <span className="text-slate-500">t½ {p.decayHalfLifeHours ?? 48}h</span>
                </div>
                <div className="font-semibold truncate">{p.partnerName}</div>
                <div className="font-mono text-[10px] text-slate-500">
                  EV ${p.expectedValueUsd.toFixed(2)} · {p.peakWindowRemainingHours ?? 0}h left
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Competitor Monetization X-Ray */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Competitor Monetization X-Ray"
          detail="Extracts rival SaaS affiliates, Amazon/TikTok Shop tags, Comment-to-DM keywords & sponsor reads"
        />

        <form onSubmit={(e) => void handleRunXray(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@competitor"
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="md:col-span-2 h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Optional public URL (https://...)"
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste rival transcript, bio CTA, DM keyword, or sponsor notes..."
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={xrayMut.isPending}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {xrayMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanEye className="w-3.5 h-3.5" />}
            <span>Run X-Ray</span>
          </button>
        </form>

        {profiles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
            {profiles.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold text-[#E1392B]">{p.competitorHandle}</span>
                  <span className="text-slate-500">{p.platform}</span>
                </div>
                <div className="font-semibold">{p.estRevenueModel}</div>
                <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                  {p.monetizationChannels.map((c) => (
                    <span key={c} className="px-1.5 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981]">
                      {c}
                    </span>
                  ))}
                  {p.detectedDmKeywords.map((k) => (
                    <span key={k} className="px-1.5 py-0.5 rounded-[2px] bg-sky-500/15 text-sky-500">
                      DM:{k}
                    </span>
                  ))}
                  {p.sponsorBrands.map((b) => (
                    <span key={b} className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/15 text-amber-600 dark:text-[#F59E0B]">
                      SPONSOR:{b}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cross-Niche Structural DNA Transfer */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Cross-Niche Structural DNA Transfer"
          detail="Ports winning pacing, hook structure, and monetization bridge from one niche into another"
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <input
            value={sourceNiche}
            onChange={(e) => setSourceNiche(e.target.value)}
            placeholder="Source niche (e.g. finance)"
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            value={targetNiche}
            onChange={(e) => setTargetNiche(e.target.value)}
            placeholder="Target niche (e.g. tech-ai)"
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={targetPlatform}
            onChange={(e) => setTargetPlatform(e.target.value)}
            className="md:col-span-2 h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <input
            value={blueprintText}
            onChange={(e) => setBlueprintText(e.target.value)}
            placeholder="Winning Format DNA or Rule to transfer..."
            className="md:col-span-4 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="button"
            disabled={transferMut.isPending}
            onClick={() => void handleTransfer()}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B0E14] font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {transferMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRightLeft className="w-3.5 h-3.5" />}
            <span>Port DNA</span>
          </button>
        </div>

        {transferResult && (
          <div className="p-3 rounded-xs border border-[#10B981]/30 bg-[#10B981]/5 space-y-2 text-xs">
            <div className="font-mono text-[10px] font-bold text-[#10B981]">
              PORTED {transferResult.sourceNiche.toUpperCase()} → {transferResult.targetNiche.toUpperCase()} ({transferResult.targetPlatform})
            </div>
            <div className="font-semibold">{transferResult.adaptedHookPattern}</div>
            <ul className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
              {transferResult.adaptedBeatCadence.map((b, i) => (
                <li key={i}>• {b}</li>
              ))}
            </ul>
            <div className="text-[11px] font-mono text-slate-500">
              Bridge: {transferResult.monetizationBridge}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={transferMut.isPending}
                onClick={() => void handleTransfer({ saveToPlaybook: true })}
                className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Save to Playbook</span>
              </button>
              <button
                type="button"
                disabled={transferMut.isPending}
                onClick={() => void handleTransfer({ createClip: true })}
                className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Flame className="w-3 h-3" />
                <span>Create Clip</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
