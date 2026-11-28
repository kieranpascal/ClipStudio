import { CheckCircle2, Play, Plus, Repeat, ShieldAlert, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  ClipRecord,
  DistributionPlatformId,
  SyndicationDryRunResult,
  SyndicationRuleV2,
} from "../../../shared/types";
import {
  useDeleteSyndicationRuleMutation,
  useDryRunSyndicationMutation,
  useGraduateTrialReelMutation,
  useUpsertSyndicationRuleMutation,
} from "../../api/distribution";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";
import { WaveCascadePanel } from "./WaveCascadePanel";

const OUTWARD_TARGETS: DistributionPlatformId[] = [
  "YouTube Shorts",
  "TikTok",
  "Instagram Carousels",
  "X/Twitter",
  "LinkedIn",
  "Threads",
  "Facebook Reels",
  "Bluesky",
];

export function SyndicationSubView({
  rules,
  clips,
}: {
  rules: SyndicationRuleV2[];
  clips: ClipRecord[];
}) {
  const { pushToast } = useUiStore();
  const { setOpen: setCopilotOpen } = useCopilotStore();

  const [name, setName] = useState("IG Trial Reel Winner -> Watermark-Free Outward");
  const [minHold, setMinHold] = useState(62);
  const [targets, setTargets] = useState<DistributionPlatformId[]>(["YouTube Shorts", "TikTok", "X/Twitter"]);
  const [stripWatermark, setStripWatermark] = useState(true);
  const [dryRunResult, setDryRunResult] = useState<SyndicationDryRunResult | null>(null);
  const [graduateClipId, setGraduateClipId] = useState(clips[0]?.id || "");

  const upsertMut = useUpsertSyndicationRuleMutation();
  const deleteMut = useDeleteSyndicationRuleMutation();
  const dryRunMut = useDryRunSyndicationMutation();
  const graduateMut = useGraduateTrialReelMutation();

  function toggleTarget(platform: DistributionPlatformId) {
    setTargets((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  }

  async function handleCreateRule(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || targets.length === 0) return;
    await upsertMut.mutateAsync({
      name: name.trim(),
      flipDirection: true,
      sourcePlatform: "Instagram Reels",
      trialReelGraduateMinHoldPct: minHold,
      stripWatermark,
      targetPlatforms: targets,
    });
    pushToast({ title: "Flip-Direction Rule Saved", tone: "emerald" });
  }

  async function handleDryRun(ruleId: string) {
    const res = await dryRunMut.mutateAsync(ruleId);
    setDryRunResult(res);
  }

  async function handleGraduate(ruleId: string, dryRun: boolean) {
    const clipId = graduateClipId || clips[0]?.id;
    if (!clipId) return;
    const res = await graduateMut.mutateAsync({ clipId, ruleId, dryRun });
    if (res.status === "awaiting_approval" && res.approvalGate) {
      setCopilotOpen(true);
      pushToast({
        title: "ASK Approval Gate Opened",
        detail: `Gate ${res.approvalGate.id} awaits approval before syndicating outward.`,
        tone: "amber",
      });
      return;
    }
    pushToast({
      title: dryRun ? "Trial Reel Graduation Preview Ready" : "Graduated & Syndicated",
      detail: `${res.targetPlatforms.length} watermark-free platform(s)`,
      tone: "emerald",
    });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Create Flip-Direction Syndication Rule"
          detail="Upgrade #4: IG Trial Reels -> Graduate Winner -> Watermark-Free Outward"
        />

        <form onSubmit={(e) => void handleCreateRule(e)} className="space-y-3 text-xs">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rule name..."
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500">Min 3s Hold (%) to Graduate</span>
              <input
                type="number"
                min={20}
                max={95}
                value={minHold}
                onChange={(e) => setMinHold(Number(e.target.value) || 62)}
                className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 font-mono">
              <input
                type="checkbox"
                checked={stripWatermark}
                onChange={(e) => setStripWatermark(e.target.checked)}
                className="accent-[#E1392B]"
              />
              <span>Strip Watermarks</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[10px] text-slate-500">Outward Targets</div>
            <div className="flex flex-wrap gap-1.5">
              {OUTWARD_TARGETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => toggleTarget(p)}
                  className={`px-2 py-1 rounded-xs border text-[11px] ${
                    targets.includes(p)
                      ? "bg-[#E1392B]/15 border-[#E1392B] text-[#E1392B] font-semibold"
                      : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={upsertMut.isPending}
            className="h-9 px-4 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save Syndication Rule</span>
          </button>
        </form>
      </section>

      <section className="xl:col-span-7 space-y-4">
        <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title={`Active Syndication Rules (${rules.length})`}
            detail="Dry-run Compliance Pre-Flight or Graduate Winning IG Trial Reel"
            rightSlot={
              clips.length > 0 && (
                <select
                  value={graduateClipId || clips[0]?.id || ""}
                  onChange={(e) => setGraduateClipId(e.target.value)}
                  className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs max-w-[200px]"
                >
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )
            }
          />

          <div className="space-y-2.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5 text-[#E1392B]" />
                      <span>{rule.name}</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                      {rule.sourcePlatform} ({rule.trialReelGraduateMinHoldPct}%+ hold) →{" "}
                      {rule.targetPlatforms.join(", ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteMut.mutateAsync(rule.id)}
                    className="p-1 text-slate-400 hover:text-[#E1392B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDryRun(rule.id)}
                    className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold inline-flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 text-[#10B981]" />
                    <span>Dry-Run Pre-Flight</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGraduate(rule.id, false)}
                    className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>Graduate &amp; Syndicate (ASK)</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {dryRunResult && (
          <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2 text-xs">
            <div className="font-mono text-[11px] font-semibold">
              Pre-Flight Dry-Run: {dryRunResult.passCount} pass · {dryRunResult.warnCount} warn ·{" "}
              {dryRunResult.failCount} fail
            </div>
            <div className="space-y-1.5">
              {dryRunResult.checks.map((c) => (
                <div
                  key={c.clipId}
                  className="p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="font-semibold truncate">{c.title}</span>
                  <span
                    className={`font-mono text-[10px] inline-flex items-center gap-1 ${
                      c.status === "pass"
                        ? "text-[#10B981]"
                        : c.status === "warn"
                          ? "text-[#F59E0B]"
                          : "text-[#E1392B]"
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {c.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <WaveCascadePanel clips={clips} />
    </div>
  );
}
