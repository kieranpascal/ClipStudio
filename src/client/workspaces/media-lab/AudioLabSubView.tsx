import { FileAudio, Loader2, Music, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type {
  AiLabBudgetSummary,
  AiLabMediaOutput,
  AiLabTranscribeOutput,
  ClipRecord,
} from "../../../shared/types";
import { useAiLabMusicMutation, useAiLabTranscribeMutation } from "../../api/mediaLab";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function AudioLabSubView({
  clips,
  selectedClipId,
  onSelectClip,
  budget,
}: {
  clips: ClipRecord[];
  selectedClipId: string;
  onSelectClip: (clipId: string) => void;
  budget?: AiLabBudgetSummary;
}) {
  const { pushToast } = useUiStore();
  const activeClip = clips.find((c) => c.id === selectedClipId) || clips[0];

  const [spokenInput, setSpokenInput] = useState("");
  const [applyToClip, setApplyToClip] = useState(true);
  const [transcribeOut, setTranscribeOut] = useState<AiLabTranscribeOutput | null>(null);

  const [musicPrompt, setMusicPrompt] = useState("Energetic tech documentary synth pulse with voiceover headroom");
  const [style, setStyle] = useState<"phonk" | "lofi" | "tech-pulse" | "suspense">("tech-pulse");
  const [bpm, setBpm] = useState(122);
  const [musicCloudPaid, setMusicCloudPaid] = useState(false);
  const [musicOut, setMusicOut] = useState<AiLabMediaOutput | null>(null);

  const transMut = useAiLabTranscribeMutation();
  const musicMut = useAiLabMusicMutation();
  const musicPreFlightUsd = musicCloudPaid ? (budget?.pricing.musicUsd ?? 0.25) : 0;

  async function handleTranscribe() {
    if (!activeClip) return;
    const res = await transMut.mutateAsync({
      clipId: activeClip.id,
      spokenTranscript: spokenInput.trim() || undefined,
      applyToClip,
    });
    setTranscribeOut(res);
    pushToast({
      title: `Transcribed ${res.wordCount} words ($0 local)`,
      detail: res.appliedToClipId ? `Applied captions to "${activeClip.title}"` : res.note,
      tone: "emerald",
    });
  }

  async function handleMusic() {
    const res = await musicMut.mutateAsync({
      prompt: musicPrompt,
      style,
      bpm,
      durationSec: 8,
      cloudPaid: musicCloudPaid,
      clipId: activeClip?.id,
    });
    setMusicOut(res);
    pushToast({
      title: res.status === "awaiting_approval" ? "ASK Gate Created" : "Music Bed Synthesized",
      detail: res.note,
      tone: res.status === "awaiting_approval" ? "amber" : "emerald",
    });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Tool 5 · Audio/Video Transcribe -> Clip Captions"
          detail="Phase 5 Local FFmpeg Whisper ($0 first)"
          rightSlot={
            <span className="px-2 py-0.5 rounded-xs font-mono text-[11px] font-semibold bg-[#10B981]/15 text-[#10B981]">
              Pre-Flight: $0.00
            </span>
          }
        />

        {activeClip && (
          <select
            value={activeClip.id}
            onChange={(e) => onSelectClip(e.target.value)}
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          >
            {clips.map((c) => (
              <option key={c.id} value={c.id}>
                Target Clip: {c.title}
              </option>
            ))}
          </select>
        )}

        <textarea
          rows={3}
          value={spokenInput}
          onChange={(e) => setSpokenInput(e.target.value)}
          placeholder="Optional: paste spoken notes/transcript to slice into timed captions, or leave blank to run local FFmpeg Whisper on the active clip..."
          className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
        />

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 font-mono">
            <input
              type="checkbox"
              checked={applyToClip}
              onChange={(e) => setApplyToClip(e.target.checked)}
              className="accent-[#E1392B]"
            />
            <span>Auto-apply captions to active clip</span>
          </label>
          <button
            type="button"
            disabled={!activeClip || transMut.isPending}
            onClick={() => void handleTranscribe()}
            className="h-8 px-3.5 rounded-xs bg-[#10B981] text-[#0B0E14] font-semibold inline-flex items-center gap-1.5"
          >
            {transMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileAudio className="w-3.5 h-3.5" />}
            <span>Transcribe ($0 Local)</span>
          </button>
        </div>

        {transcribeOut && (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-1.5 text-xs">
            <div className="font-mono text-[11px] text-[#10B981]">
              {transcribeOut.mode} · {transcribeOut.wordCount} words · {transcribeOut.segments.length} segments
            </div>
            <div className="text-slate-600 dark:text-slate-300">{transcribeOut.text}</div>
          </div>
        )}
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Tool 6 · Lyria / Royalty-Free Music Bed"
          detail={musicCloudPaid ? "Paid Cloud Lyria (ASK Gated)" : "$0 Local 24kHz WAV Bed Synth"}
          rightSlot={
            <span
              className={`px-2 py-0.5 rounded-xs font-mono text-[11px] font-semibold ${
                musicPreFlightUsd > 0 ? "bg-[#F59E0B]/15 text-[#F59E0B]" : "bg-[#10B981]/15 text-[#10B981]"
              }`}
            >
              Pre-Flight: ${musicPreFlightUsd.toFixed(2)}
            </span>
          }
        />

        <div className="grid grid-cols-2 gap-2 text-xs">
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as typeof style)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="tech-pulse">Tech Pulse</option>
            <option value="lofi">Lo-Fi Ambient</option>
            <option value="phonk">Phonk Drift</option>
            <option value="suspense">Suspense Riser</option>
          </select>
          <input
            type="number"
            min={60}
            max={180}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value) || 122)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
        </div>

        <textarea
          rows={2}
          value={musicPrompt}
          onChange={(e) => setMusicPrompt(e.target.value)}
          className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 font-mono">
            <input
              type="checkbox"
              checked={musicCloudPaid}
              onChange={(e) => setMusicCloudPaid(e.target.checked)}
              className="accent-[#E1392B]"
            />
            <span>Use Paid Cloud Lyria (ASK Gate)</span>
          </label>
          <button
            type="button"
            disabled={musicMut.isPending}
            onClick={() => void handleMusic()}
            className="h-8 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {musicMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Music className="w-3.5 h-3.5" />}
            <span>{musicCloudPaid ? "Request Paid Lyria" : "Synthesize $0 WAV"}</span>
          </button>
        </div>

        {musicOut && (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[11px]">
              {musicOut.status === "awaiting_approval" ? (
                <span className="text-[#F59E0B] inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  ASK Gate {musicOut.approvalGate?.id} pending — approve in Copilot Drawer before spend.
                </span>
              ) : (
                <span className="text-[#10B981]">{musicOut.note}</span>
              )}
            </div>
            {musicOut.fileUrl && <audio controls src={musicOut.fileUrl} className="w-full h-9" />}
          </div>
        )}
      </section>
    </div>
  );
}
