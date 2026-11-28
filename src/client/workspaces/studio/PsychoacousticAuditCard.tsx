import { Activity, Eye, Loader2, Scissors, Zap } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, FirstFrameAuditResult } from "../../../shared/types";
import {
  useClipTelemetryQuery,
  useRunPsychoacousticScanMutation,
} from "../../api/apexIntel";
import { useAutoJumpCutMutation } from "../../api/studioAcademyPitch";
import { useUiStore } from "../../stores/uiStore";

export function PsychoacousticAuditCard({ clip }: { clip: ClipRecord }) {
  const { pushToast } = useUiStore();
  const telemetryQuery = useClipTelemetryQuery(clip.id);
  const scanMut = useRunPsychoacousticScanMutation();
  const jumpMut = useAutoJumpCutMutation();
  const [firstFrame, setFirstFrame] = useState<FirstFrameAuditResult | null>(null);

  const latestScan = telemetryQuery.data?.scans?.[0] ?? null;

  async function handleScan() {
    const res = await scanMut.mutateAsync({ clipId: clip.id });
    setFirstFrame(res.firstFrameAudit);
    pushToast({
      title: `Psychoacoustic Scan: Pacing ${res.scan.pacingScore}/100`,
      detail: `First-Frame Contrast ${res.firstFrameAudit.contrastScore}/100 · ${res.scan.deadZoneCutList.length} dead-zone cut(s)`,
      tone: res.scan.pacingScore >= 75 ? "emerald" : "amber",
    });
  }

  return (
    <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] text-[#E1392B] font-semibold flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" />
            <span>FFMPEG PSYCHOACOUSTIC SCANNER &amp; FIRST-FRAME SCROLL-STOP AUDIT</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Detects &gt;0.4s dead air, flat audio, &gt;3.5s static frames, &amp; mobile first-frame contrast.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={scanMut.isPending}
            onClick={() => void handleScan()}
            className="h-7 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold text-[11px] inline-flex items-center gap-1.5"
          >
            {scanMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Scissors className="w-3 h-3" />}
            <span>Run Psychoacoustic Scan</span>
          </button>
          <button
            type="button"
            disabled={jumpMut.isPending}
            onClick={async () => {
              const res = await jumpMut.mutateAsync({ clipId: clip.id });
              pushToast({
                title: `Auto Jump-Cut Applied (-${res.secondsTrimmed}s)`,
                detail: `${res.beforeDurationSec}s → ${res.afterDurationSec}s (${res.cutsApplied} cuts)`,
                tone: "emerald",
              });
            }}
            className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981] font-semibold text-[11px] inline-flex items-center gap-1"
          >
            {jumpMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            <span>Auto Jump-Cut</span>
          </button>
        </div>
      </div>

      {latestScan && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">PACING SCORE</div>
              <div className="font-bold text-sm text-[#10B981]">{latestScan.pacingScore}/100</div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">FIRST-FRAME</div>
              <div className="font-bold text-sm">
                {Math.round(latestScan.firstFrameContrastScore)}/100
              </div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">SILENCE ZONES</div>
              <div className="font-bold text-sm">{latestScan.silenceZones.length}</div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">SCENE CUTS</div>
              <div className="font-bold text-sm">{latestScan.sceneCutTimestamps.length}</div>
            </div>
          </div>

          <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold">
              <Eye className="w-3.5 h-3.5 text-sky-500" />
              <span>
                LEGIBILITY:{" "}
                {latestScan.firstFrameLegibilityVerdict.toUpperCase().replace(/_/g, " ")}
              </span>
            </span>
            {firstFrame && (
              <span className="font-mono text-[10px] text-slate-500">
                YAVG {firstFrame.luminanceAvg} · Spread {firstFrame.contrastSpread} ·{" "}
                {firstFrame.hookBannerWords} banner words
              </span>
            )}
          </div>

          {latestScan.deadZoneCutList.length > 0 && (
            <div className="space-y-1">
              <div className="font-mono text-[10px] text-slate-500 uppercase font-semibold">
                Dead-Zone Cut List ({latestScan.deadZoneCutList.length})
              </div>
              {latestScan.deadZoneCutList.map((dz) => (
                <div
                  key={dz.id}
                  className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B] flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate">{dz.recommendation}</span>
                  <span
                    className={`font-mono text-[10px] shrink-0 font-bold ${
                      dz.severity === "crimson" ? "text-[#E1392B]" : "text-[#F59E0B]"
                    }`}
                  >
                    {dz.startSec}s–{dz.endSec}s ({dz.kind})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
