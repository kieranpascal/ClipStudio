import { Check, Compass, Copy, Loader2 } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, PlatformExpansionPack } from "../../../shared/types";
import { useExpand12PlatformsMutation } from "../../api/distribution";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function PlatformExpansionSubView({ clips }: { clips: ClipRecord[] }) {
  const [clipId, setClipId] = useState(clips[0]?.id || "");
  const [customTitle, setCustomTitle] = useState("");
  const [ctaType, setCtaType] = useState<"go" | "lp">("go");
  const [jurisdiction, setJurisdiction] = useState<"UK" | "US" | "EU">("UK");
  const [packs, setPacks] = useState<PlatformExpansionPack[]>([]);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  const expandMut = useExpand12PlatformsMutation();

  async function handleGenerate() {
    const res = await expandMut.mutateAsync({
      clipId: clipId || undefined,
      title: customTitle.trim() || undefined,
      ctaType,
      jurisdiction,
    });
    setPacks(res.packs);
  }

  function handleCopy(pack: PlatformExpansionPack) {
    const text = `${pack.title}\n\n${pack.caption}\n\n${pack.hashtags.join(" ")}`;
    navigator.clipboard.writeText(text);
    setCopiedPlatform(pack.platform);
    setTimeout(() => setCopiedPlatform(null), 1500);
  }

  return (
    <div className="p-5 space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="12-Platform Expansion Engine"
          detail="Generates native titles, hooks, captions, hashtags, upfront disclosure & /go or /lp CTAs across all 12 platforms"
        />

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
          <select
            value={clipId}
            onChange={(e) => setClipId(e.target.value)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="">Latest Active Clip</option>
            {clips.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <input
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Override title (optional)..."
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] md:col-span-2"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={ctaType}
              onChange={(e) => setCtaType(e.target.value as "go" | "lp")}
              className="h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            >
              <option value="go">/go CTA</option>
              <option value="lp">/lp Bridge</option>
            </select>
            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value as "UK" | "US" | "EU")}
              className="h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            >
              <option value="UK">UK ASA</option>
              <option value="US">US FTC</option>
              <option value="EU">EU</option>
            </select>
          </div>

          <button
            type="button"
            disabled={expandMut.isPending}
            onClick={() => void handleGenerate()}
            className="h-9 px-4 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {expandMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Compass className="w-3.5 h-3.5" />}
            <span>Expand 12 Platforms</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {packs.map((pack) => (
          <div
            key={pack.platform}
            className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2 text-xs flex flex-col justify-between"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm">{pack.platform}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-[#10B981]/15 text-[#10B981]">
                  {pack.aspectRatio}
                </span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Target: {pack.durationTarget} · CTA {pack.ctaLink}
              </div>
              <div className="p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] font-semibold">
                {pack.title}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                {pack.caption}
              </p>
              <div className="font-mono text-[10px] text-sky-400">{pack.hashtags.join(" ")}</div>
            </div>

            <div className="pt-2 border-t border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-500 truncate">{pack.disclosure}</span>
              <button
                type="button"
                onClick={() => handleCopy(pack)}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#E1392B] text-[11px] inline-flex items-center gap-1 shrink-0"
              >
                {copiedPlatform === pack.platform ? (
                  <Check className="w-3 h-3 text-[#10B981]" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedPlatform === pack.platform ? "Copied" : "Copy Pack"}</span>
              </button>
            </div>
          </div>
        ))}
        {packs.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 p-8 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
            Click <strong>Expand 12 Platforms</strong> to generate native packs across YouTube Shorts, TikTok, IG Reels, IG Carousels, X/Twitter, LinkedIn, Threads, Facebook Reels, Snapchat Spotlight, Pinterest Idea Pins, Rumble, and Bluesky.
          </div>
        )}
      </div>
    </div>
  );
}
