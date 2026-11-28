import { Globe, Loader2, Mic, MessageSquare, ShieldAlert, Volume2, Wand2 } from "lucide-react";
import { useState } from "react";
import type {
  ClipRecord,
  LoudnessPresetId,
  ReviewNote,
  SlangCorrection,
  SupportedLocale,
  VoiceProfileId,
} from "../../../shared/types";
import {
  useAddReviewNoteMutation,
  useApplySlangMutation,
  useClipAssetsQuery,
  useLocalizeClipMutation,
  useSaveSlangMutation,
  useStudioCapabilitiesQuery,
  useSubtitleGuardMutation,
  useVoiceoverMasterMutation,
  useWhisperTranscribeMutation,
} from "../../api/studio";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

const TEMPLATES = [
  { id: "split-stack", label: "Split Stack" },
  { id: "fullscreen-pip", label: "Full + PiP" },
  { id: "blurred-backdrop", label: "Blur Backdrop" },
  { id: "reaction-focus", label: "Reaction 55/45" },
  { id: "dual-cam", label: "Dual-Cam" },
  { id: "hud-zoom", label: "HUD Zoom" },
] as const;

export function CutInspectorCaptionsAudioPanel({ clip }: { clip: ClipRecord }) {
  const { draft, playheadSec, applyDraftChange } = useStudioStore();
  const { pushToast } = useUiStore();
  const capsQuery = useStudioCapabilitiesQuery();
  const assetsQuery = useClipAssetsQuery(clip.id);

  const localize = useLocalizeClipMutation();
  const subtitleGuard = useSubtitleGuardMutation();
  const masterVo = useVoiceoverMasterMutation();
  const whisper = useWhisperTranscribeMutation();
  const applySlang = useApplySlangMutation();
  const saveSlang = useSaveSlangMutation();
  const addNote = useAddReviewNoteMutation();

  const [voiceName, setVoiceName] = useState<VoiceProfileId>("Kore");
  const [presetId, setPresetId] = useState<LoudnessPresetId>("youtube_tiktok");
  const [voScript, setVoScript] = useState(clip.transcript || clip.title);
  const [noteText, setNoteText] = useState("");
  const [slangWrong, setSlangWrong] = useState("");
  const [slangRight, setSlangRight] = useState("");

  const layout = draft?.layout || {};
  const locales = capsQuery.data?.locales || [];
  const slangDict: SlangCorrection[] = capsQuery.data?.slangDictionary || [];
  const latestVo = (assetsQuery.data?.assets || []).find((a) => a.assetRole === "voiceover_wav");
  const reviewNotes = (Array.isArray(clip.reviewNotes) ? clip.reviewNotes : []) as ReviewNote[];

  async function handleAddSlang() {
    if (!slangWrong.trim() || !slangRight.trim()) return;
    const next = [...slangDict, { wrong: slangWrong.trim(), right: slangRight.trim() }];
    await saveSlang.mutateAsync(next);
    setSlangWrong("");
    setSlangRight("");
    pushToast({ title: "Slang Dictionary updated", tone: "emerald" });
  }

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Template & Hook Banner */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
        <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
          LAYOUT TEMPLATE &amp; HOOK BANNER
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                applyDraftChange((prev) => ({
                  ...prev,
                  layout: { ...prev.layout, template: t.id },
                }))
              }
              className={`h-7 px-2 rounded-xs border text-[11px] font-semibold ${
                layout.template === t.id
                  ? "bg-[#E1392B] border-[#E1392B] text-white"
                  : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={String(layout.hookBannerText || "")}
          onChange={(e) =>
            applyDraftChange((prev) => ({
              ...prev,
              layout: { ...prev.layout, hookBannerText: e.target.value },
            }))
          }
          placeholder="Top hook banner text..."
          className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
        />
      </section>

      {/* 2. 12-Language Localization + Baked-Subtitle Guard + Slang */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] text-sky-500 font-semibold inline-flex items-center gap-1">
            <Globe className="w-3 h-3" />
            <span>12-LANGUAGE LOCALIZATION &amp; CAPTION GUARD</span>
          </div>
          <select
            aria-label="Localize clip language"
            value={clip.activeLocale || "en"}
            disabled={localize.isPending}
            onChange={async (e) => {
              const locale = e.target.value as SupportedLocale;
              const res = await localize.mutateAsync({ clipId: clip.id, locale });
              applyDraftChange((prev) => ({ ...prev, captions: res.track.captions }));
              pushToast({
                title: `Localized to ${res.track.languageName}`,
                detail: `Provider: ${res.provider}`,
                tone: "emerald",
              });
            }}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono text-[11px]"
          >
            {locales.map((l) => (
              <option key={l.code} value={l.code}>
                {l.code.toUpperCase()} · {l.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={async () => {
              const nextVal = !Boolean(layout.hasBakedSourceCaptions);
              const res = await subtitleGuard.mutateAsync({
                clipId: clip.id,
                hasBakedSourceCaptions: nextVal,
                autoShiftCollisionMargin: true,
              });
              applyDraftChange((prev) => ({
                ...prev,
                layout: { ...prev.layout, hasBakedSourceCaptions: nextVal, autoShiftCollisionMargin: true },
              }));
              pushToast({
                title: res.report.hasCollisionRisk
                  ? `Collision Guard Active (MarginV ${res.report.recommendedMarginV}px)`
                  : "No caption collision risk",
                tone: res.report.hasCollisionRisk ? "amber" : "emerald",
              });
            }}
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] inline-flex items-center gap-1"
          >
            <ShieldAlert className="w-3 h-3 text-[#F59E0B]" />
            <span>
              Baked-Subtitle Guard: {layout.hasBakedSourceCaptions ? "ON (Shifted)" : "Auto"}
            </span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const res = await whisper.mutateAsync(clip.id);
              if (res.segments.length > 0) {
                applyDraftChange((prev) => ({ ...prev, captions: res.segments }));
              }
              pushToast({
                title: `Whisper (${res.mode})`,
                detail: res.note,
                tone: "emerald",
              });
            }}
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] inline-flex items-center gap-1"
          >
            {whisper.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3 text-[#E1392B]" />}
            <span>Local Whisper Captions</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <input
            type="text"
            value={slangWrong}
            onChange={(e) => setSlangWrong(e.target.value)}
            placeholder="Misheard (e.g. gta six)"
            className="h-7 flex-1 min-w-[110px] px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <input
            type="text"
            value={slangRight}
            onChange={(e) => setSlangRight(e.target.value)}
            placeholder="Fix (GTA VI)"
            className="h-7 flex-1 min-w-[90px] px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <button
            type="button"
            onClick={handleAddSlang}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold"
          >
            +Rule
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await applySlang.mutateAsync(clip.id);
              pushToast({
                title: `Slang Fix: ${res.replacements} replacement(s)`,
                tone: "emerald",
              });
            }}
            className="h-7 px-2.5 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B1120] font-semibold"
          >
            Apply ({slangDict.length})
          </button>
        </div>
      </section>

      {/* 3. Broadcast WAV Voiceover & LUFS DSP */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[10px] text-[#10B981] font-semibold inline-flex items-center gap-1">
            <Mic className="w-3 h-3" />
            <span>BROADCAST WAV VOICEOVER &amp; LUFS DSP</span>
          </div>
          {latestVo && (
            <span className="font-mono text-[10px] text-[#10B981]">
              {String((latestVo.metadata as Record<string, unknown> | null)?.measuredLufs ?? "-14")} LUFS
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value as VoiceProfileId)}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="Kore">Kore · Tech Anchor</option>
            <option value="Puck">Puck · Gaming Hype</option>
            <option value="Charon">Charon · Deep Docu</option>
            <option value="Fenrir">Fenrir · Suspense Hook</option>
            <option value="Zephyr">Zephyr · Explainer</option>
          </select>
          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value as LoudnessPresetId)}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="youtube_tiktok">-14 LUFS (YT / TikTok)</option>
            <option value="shorts_punch">-11 LUFS (Shorts Punch)</option>
            <option value="podcast_longform">-16 LUFS (Long-Form)</option>
          </select>
        </div>

        <textarea
          rows={2}
          value={voScript}
          onChange={(e) => setVoScript(e.target.value)}
          className="w-full p-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
        />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={masterVo.isPending}
            onClick={async () => {
              const res = await masterVo.mutateAsync({
                clipId: clip.id,
                voiceName,
                presetId,
                script: voScript,
              });
              pushToast({
                title: `Mastered WAV (${res.measuredLufs} LUFS / ${res.truePeakDbtp} dBTP)`,
                detail: res.filePath,
                tone: "emerald",
              });
            }}
            className="h-8 px-3 rounded-xs bg-[#10B981] hover:bg-[#0ea572] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {masterVo.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>Master Broadcast WAV</span>
          </button>

          {latestVo?.sourceUrl && (
            <audio controls src={latestVo.sourceUrl} className="h-8 max-w-[200px]" />
          )}
        </div>
      </section>

      {/* 4. Review Notes */}
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
        <div className="font-mono text-[10px] text-slate-500 font-semibold inline-flex items-center gap-1">
          <MessageSquare className="w-3 h-3" />
          <span>TIMELINE REVIEW NOTES ({reviewNotes.length})</span>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Pin note at ${playheadSec.toFixed(1)}s...`}
            className="flex-1 h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <button
            type="button"
            onClick={async () => {
              if (!noteText.trim()) return;
              await addNote.mutateAsync({
                clipId: clip.id,
                timeSec: playheadSec,
                author: "Producer",
                text: noteText.trim(),
              });
              setNoteText("");
            }}
            className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold"
          >
            Pin
          </button>
        </div>
        {reviewNotes.slice(-3).map((n) => (
          <div key={n.id} className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
            [{n.timeSec}s] {n.text}
          </div>
        ))}
      </section>
    </div>
  );
}
