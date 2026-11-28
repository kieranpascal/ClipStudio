import { Layers, Loader2, Play, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import type {
  ClipRecord,
  GenerateMotionCardResponse,
  MotionCardTemplateId,
} from "../../../shared/types";
import { useSynthesizeMotionCardMutation } from "../../api/apexIntel";
import { useInjectVaultAssetMutation } from "../../api/mediaLab";
import { useMotionCardGalleryQuery } from "../../api/studioAcademyPitch";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const TEMPLATES: Array<{ id: MotionCardTemplateId; label: string; sampleMetric: string }> = [
  { id: "payout_receipt", label: "Payout Receipt (Emerald)", sampleMetric: "+$1,420.00" },
  { id: "stat_counter", label: "Stat Counter (Crimson)", sampleMetric: "4.8x ROI" },
  { id: "imessage_bubble", label: "iMessage / DM Bubble", sampleMetric: '"LINK SENT ✓"' },
  { id: "vs_comparison", label: "VS Comparison Card", sampleMetric: "$0 vs $300/mo" },
  { id: "dashboard_kpi_pop", label: "Dashboard KPI Pop", sampleMetric: "$84.20 EPC" },
  { id: "comment_reply_card", label: "Comment Reply Card", sampleMetric: 'DM "STACK"' },
];

const ACCENT_SWATCHES = ["#10B981", "#E1392B", "#38BDF8", "#F59E0B", "#A855F7"];

export function MotionCardSynthCard({ activeClip }: { activeClip?: ClipRecord }) {
  const { pushToast } = useUiStore();
  const synthMut = useSynthesizeMotionCardMutation();
  const injectMut = useInjectVaultAssetMutation();
  const galleryQuery = useMotionCardGalleryQuery();

  const [template, setTemplate] = useState<MotionCardTemplateId>("payout_receipt");
  const [headline, setHeadline] = useState("RECURRING SAAS PAYOUT");
  const [metricValue, setMetricValue] = useState("+$1,420.00");
  const [subtitle, setSubtitle] = useState("30% Monthly RevShare · 0 Cloud Render Cost");
  const [accentColor, setAccentColor] = useState("#10B981");
  const [durationSec, setDurationSec] = useState(4);
  const [output, setOutput] = useState<GenerateMotionCardResponse | null>(null);
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);

  const gallery = galleryQuery.data?.cards || [];

  async function handleGenerate() {
    const res = await synthMut.mutateAsync({
      template,
      headline: headline.trim() || "CREATOR PAYOUT",
      metricValue: metricValue.trim() || "+$1,420.00",
      subtitle: subtitle.trim() || "Synthesized locally via FFmpeg",
      accentColor,
      clipId: activeClip?.id,
      durationSec,
    });
    setOutput(res);
    void galleryQuery.refetch();
    pushToast({
      title: `Synthesized $0 Motion Card (${res.width}x${res.height} MP4)`,
      detail: `Saved to Gallery (${res.asset.id}) with PNG poster thumbnail`,
      tone: "emerald",
    });
  }

  return (
    <section className="xl:col-span-2 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="$0 Procedural Hook-Prop Compositor & Visual Gallery (6 Templates · 1080×1920)"
        detail="Generates kinetic prop cards + crisp PNG poster thumbnails locally via FFmpeg at $0 cloud cost"
        rightSlot={
          <span className="px-2 py-0.5 rounded-xs bg-[#10B981]/15 text-[#10B981] font-mono text-[11px] font-semibold">
            Cost: $0.00 · {gallery.length} Props
          </span>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
        <select
          aria-label="Motion card template"
          value={template}
          onChange={(e) => {
            const id = e.target.value as MotionCardTemplateId;
            setTemplate(id);
            const found = TEMPLATES.find((t) => t.id === id);
            if (found) setMetricValue(found.sampleMetric);
          }}
          className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
        >
          {TEMPLATES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <input
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Card headline..."
          className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        />
        <input
          value={metricValue}
          onChange={(e) => setMetricValue(e.target.value)}
          placeholder="Metric value..."
          className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
        />
        <input
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Subtitle..."
          className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        />
        <button
          type="button"
          disabled={synthMut.isPending}
          onClick={() => void handleGenerate()}
          className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center justify-center gap-1.5"
        >
          {synthMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
          <span>Synthesize $0 Card</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">ACCENT:</span>
          {ACCENT_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Accent ${hex}`}
              onClick={() => setAccentColor(hex)}
              className={`w-5 h-5 rounded-xs border ${accentColor === hex ? "ring-2 ring-white border-white" : "border-[#252C3B]"}`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
        <label className="flex items-center gap-1.5 font-mono">
          <span className="text-slate-500">DURATION:</span>
          <select
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            {[2, 3, 4, 5, 6, 8].map((s) => (
              <option key={s} value={s}>{s}s</option>
            ))}
          </select>
        </label>
      </div>

      {output && (
        <div className="p-3 rounded-xs border border-[#10B981]/30 bg-[#F3F5F8] dark:bg-[#0E1117] flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="space-y-1.5 min-w-0">
            <div className="font-mono text-[11px] font-bold text-[#10B981] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                READY · {output.width}×{output.height} MP4 ({output.durationSec}s) · Asset {output.asset.id}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 font-mono truncate">Stream: {output.streamUrl}</div>
            {activeClip && (
              <button
                type="button"
                disabled={injectMut.isPending}
                onClick={async () => {
                  const res = await injectMut.mutateAsync({
                    assetId: output.asset.id,
                    clipId: activeClip.id,
                    mode: "single",
                  });
                  pushToast({
                    title: "Motion Card Injected into Cut Studio",
                    detail: `Added ${res.injectedCues.length} cue to "${res.clip.title}"`,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[11px] inline-flex items-center gap-1"
              >
                <Wand2 className="w-3 h-3" />
                <span>Inject into {activeClip.title.slice(0, 28)}</span>
              </button>
            )}
          </div>
          <video controls src={output.streamUrl} className="max-h-56 rounded-xs border border-[#252C3B] shrink-0" />
        </div>
      )}

      {gallery.length > 0 && (
        <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#252C3B] space-y-2">
          <div className="font-mono text-[10px] text-slate-500 uppercase font-bold">
            Visual $0 Hook-Prop Thumbnail Gallery ({gallery.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {gallery.slice(0, 8).map((item) => (
              <div
                key={item.assetId}
                className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] overflow-hidden flex flex-col justify-between"
              >
                {playingAssetId === item.assetId ? (
                  <video controls autoPlay src={item.streamUrl} className="w-full h-44 object-cover bg-[#0B0E14]" />
                ) : item.posterThumbnailUrl ? (
                  <img
                    src={item.posterThumbnailUrl}
                    alt={item.headline}
                    className="w-full h-44 object-cover bg-[#0B0E14]"
                  />
                ) : (
                  <div className="w-full h-44 bg-[#0B0E14] flex items-center justify-center font-mono text-[10px] text-slate-500">
                    {item.template}
                  </div>
                )}
                <div className="p-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                    <span className="text-[#10B981] font-bold">{item.template}</span>
                    <span className="text-slate-500">{item.durationSec}s · $0</span>
                  </div>
                  <div className="font-semibold truncate">{item.headline}</div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setPlayingAssetId(playingAssetId === item.assetId ? null : item.assetId)}
                      className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-mono inline-flex items-center gap-1"
                    >
                      <Play className="w-3 h-3" />
                      <span>{playingAssetId === item.assetId ? "Poster" : "Preview Video"}</span>
                    </button>
                    {activeClip && (
                      <button
                        type="button"
                        disabled={injectMut.isPending}
                        onClick={async () => {
                          const res = await injectMut.mutateAsync({
                            assetId: item.assetId,
                            clipId: activeClip.id,
                            mode: "single",
                          });
                          pushToast({
                            title: "Hook Prop Injected into Active Clip",
                            detail: `Added ${res.injectedCues.length} cue to "${res.clip.title}"`,
                            tone: "emerald",
                          });
                        }}
                        className="h-7 px-2 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[10px] inline-flex items-center gap-1"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>Inject</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
