import { Film, Image as ImageIcon, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type { AiLabBudgetSummary, AiLabMediaOutput, ClipRecord } from "../../../shared/types";
import { useAiLabImageMutation, useAiLabVideoMutation } from "../../api/mediaLab";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { MotionCardSynthCard } from "./MotionCardSynthCard";

export function VisualGenSubView({
  clips,
  selectedClipId,
  budget,
}: {
  clips: ClipRecord[];
  selectedClipId: string;
  budget?: AiLabBudgetSummary;
}) {
  const { pushToast } = useUiStore();
  const activeClip = clips.find((c) => c.id === selectedClipId) || clips[0];

  const [imgPrompt, setImgPrompt] = useState("Editorial 9:16 creator cover frame with crimson tally accent");
  const [imgTitle, setImgTitle] = useState("WHY 94% MISS THIS HOOK");
  const [imgAspect, setImgAspect] = useState<"9:16" | "16:9" | "1:1" | "4:5">("9:16");
  const [imgQuality, setImgQuality] = useState<"fast" | "pro">("fast");
  const [imgCloudPaid, setImgCloudPaid] = useState(false);
  const [imgOut, setImgOut] = useState<AiLabMediaOutput | null>(null);

  const [vidPrompt, setVidPrompt] = useState("Slow push-in across dark broadcast studio desk with glowing monitors");
  const [vidAspect, setVidAspect] = useState<"9:16" | "16:9">("9:16");
  const [vidStyle, setVidStyle] = useState<"ken-burns-in" | "pan-right" | "pulse-zoom">("ken-burns-in");
  const [vidCloudPaid, setVidCloudPaid] = useState(false);
  const [vidOut, setVidOut] = useState<AiLabMediaOutput | null>(null);

  const imgMut = useAiLabImageMutation();
  const vidMut = useAiLabVideoMutation();

  const imgPreFlightUsd = imgCloudPaid
    ? imgQuality === "pro"
      ? (budget?.pricing.imageProUsd ?? 0.12)
      : (budget?.pricing.imageFastUsd ?? 0.04)
    : 0;
  const vidPreFlightUsd = vidCloudPaid ? (budget?.pricing.videoUsd ?? 0.35) : 0;

  async function handleRunImage() {
    const res = await imgMut.mutateAsync({
      prompt: imgPrompt,
      title: imgTitle,
      aspectRatio: imgAspect,
      quality: imgQuality,
      cloudPaid: imgCloudPaid,
      clipId: activeClip?.id,
    });
    setImgOut(res);
    pushToast({
      title: res.status === "awaiting_approval" ? "ASK Gate Created" : "Image Generated",
      detail: res.note,
      tone: res.status === "awaiting_approval" ? "amber" : "emerald",
    });
  }

  async function handleRunVideo() {
    const res = await vidMut.mutateAsync({
      prompt: vidPrompt,
      aspectRatio: vidAspect,
      durationSec: 5,
      motionStyle: vidStyle,
      cloudPaid: vidCloudPaid,
      clipId: activeClip?.id,
    });
    setVidOut(res);
    pushToast({
      title: res.status === "awaiting_approval" ? "ASK Gate Created" : "Video Generated",
      detail: res.note,
      tone: res.status === "awaiting_approval" ? "amber" : "emerald",
    });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Tool 3 · Image Create & Cover Poster"
          detail={imgCloudPaid ? "Paid Cloud (ASK Gated)" : "$0 Local SVG Poster"}
          rightSlot={
            <span
              className={`px-2 py-0.5 rounded-xs font-mono text-[11px] font-semibold ${
                imgPreFlightUsd > 0 ? "bg-[#F59E0B]/15 text-[#F59E0B]" : "bg-[#10B981]/15 text-[#10B981]"
              }`}
            >
              Pre-Flight: ${imgPreFlightUsd.toFixed(2)}
            </span>
          }
        />

        <div className="grid grid-cols-2 gap-2 text-xs">
          <input
            value={imgTitle}
            onChange={(e) => setImgTitle(e.target.value)}
            placeholder="Cover Headline"
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <select
            value={imgAspect}
            onChange={(e) => setImgAspect(e.target.value as typeof imgAspect)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="9:16">9:16 Vertical</option>
            <option value="4:5">4:5 Carousel</option>
            <option value="16:9">16:9 YouTube</option>
            <option value="1:1">1:1 Square</option>
          </select>
        </div>

        <textarea
          rows={2}
          value={imgPrompt}
          onChange={(e) => setImgPrompt(e.target.value)}
          className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 font-mono">
            <input
              type="checkbox"
              checked={imgCloudPaid}
              onChange={(e) => setImgCloudPaid(e.target.checked)}
              className="accent-[#E1392B]"
            />
            <span>Use Paid Cloud Image (ASK Gate)</span>
          </label>
          {imgCloudPaid && (
            <select
              value={imgQuality}
              onChange={(e) => setImgQuality(e.target.value as typeof imgQuality)}
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px]"
            >
              <option value="fast">Fast ($0.04)</option>
              <option value="pro">Pro ($0.12)</option>
            </select>
          )}
          <button
            type="button"
            disabled={imgMut.isPending}
            onClick={() => void handleRunImage()}
            className="h-8 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {imgMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
            <span>{imgCloudPaid ? "Request Paid Image" : "Generate $0 Poster"}</span>
          </button>
        </div>

        {imgOut && (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[11px]">
              {imgOut.status === "awaiting_approval" ? (
                <span className="text-[#F59E0B] inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  ASK Gate {imgOut.approvalGate?.id} pending — approve in Copilot Drawer or Command Inbox.
                </span>
              ) : (
                <span className="text-[#10B981]">{imgOut.note}</span>
              )}
            </div>
            {imgOut.dataUri && (
              <img
                src={imgOut.dataUri}
                alt="Generated poster preview"
                className="max-h-56 rounded-xs border border-[#252C3B] mx-auto"
              />
            )}
          </div>
        )}
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Tool 4 · Text/Image-to-Video Motion"
          detail={vidCloudPaid ? "Paid Cloud Omni Video (ASK)" : "$0 Local FFmpeg Ken-Burns MP4"}
          rightSlot={
            <span
              className={`px-2 py-0.5 rounded-xs font-mono text-[11px] font-semibold ${
                vidPreFlightUsd > 0 ? "bg-[#F59E0B]/15 text-[#F59E0B]" : "bg-[#10B981]/15 text-[#10B981]"
              }`}
            >
              Pre-Flight: ${vidPreFlightUsd.toFixed(2)}
            </span>
          }
        />

        <div className="grid grid-cols-2 gap-2 text-xs">
          <select
            value={vidStyle}
            onChange={(e) => setVidStyle(e.target.value as typeof vidStyle)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="ken-burns-in">Ken Burns Zoom-In</option>
            <option value="pan-right">Cinematic Pan Right</option>
            <option value="pulse-zoom">Pulse Beat Zoom</option>
          </select>
          <select
            value={vidAspect}
            onChange={(e) => setVidAspect(e.target.value as typeof vidAspect)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="9:16">9:16 Vertical</option>
            <option value="16:9">16:9 Landscape</option>
          </select>
        </div>

        <textarea
          rows={2}
          value={vidPrompt}
          onChange={(e) => setVidPrompt(e.target.value)}
          className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 font-mono">
            <input
              type="checkbox"
              checked={vidCloudPaid}
              onChange={(e) => setVidCloudPaid(e.target.checked)}
              className="accent-[#E1392B]"
            />
            <span>Use Paid Cloud Video (ASK Gate)</span>
          </label>
          <button
            type="button"
            disabled={vidMut.isPending}
            onClick={() => void handleRunVideo()}
            className="h-8 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {vidMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
            <span>{vidCloudPaid ? "Request Paid Video" : "Render $0 Motion MP4"}</span>
          </button>
        </div>

        {vidOut && (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="font-mono text-[11px]">
              {vidOut.status === "awaiting_approval" ? (
                <span className="text-[#F59E0B] inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  ASK Gate {vidOut.approvalGate?.id} pending — approve in Copilot Drawer before spend.
                </span>
              ) : (
                <span className="text-[#10B981]">{vidOut.note}</span>
              )}
            </div>
            {vidOut.fileUrl && (
              <video
                controls
                src={vidOut.fileUrl}
                className="max-h-56 rounded-xs border border-[#252C3B] mx-auto"
              />
            )}
          </div>
        )}
      </section>

      <MotionCardSynthCard activeClip={activeClip} />
    </div>
  );
}
