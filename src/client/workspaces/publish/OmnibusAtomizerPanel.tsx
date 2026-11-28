import { ExternalLink, Layers, Loader2, Radio, Rss } from "lucide-react";
import { useState } from "react";
import type { AtomizedClipPack, ClipRecord } from "../../../shared/types";
import { useAtomizeClipOmnibusMutation } from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

type ModalityTab = "video" | "carousels" | "community" | "seo" | "podcast";

export function OmnibusAtomizerPanel({ clips }: { clips: ClipRecord[] }) {
  const [clipId, setClipId] = useState(clips[0]?.id || "demo_clip_01");
  const [jurisdiction, setJurisdiction] = useState<"UK" | "US" | "EU">("UK");
  const [pack, setPack] = useState<AtomizedClipPack | null>(null);
  const [tab, setTab] = useState<ModalityTab>("video");
  const atomizeMut = useAtomizeClipOmnibusMutation();

  async function handleAtomize() {
    const res = await atomizeMut.mutateAsync({
      clipId: clipId || clips[0]?.id || "demo_clip_01",
      jurisdiction,
    });
    setPack(res.pack);
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title="5-Modality Content Atomizer & Public RSS 2.0 Syndication"
        detail="Turns 1 Clip or Blueprint into 12 Short-Form Videos, 6 Visual Carousels, 5 Community Broadcasts, SEO Article + Quora/GBP, and Micro-Podcast RSS"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <a
              href="/feed/podcast.xml"
              target="_blank"
              rel="noreferrer"
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1 hover:border-[#10B981]"
            >
              <Radio className="w-3 h-3 text-[#10B981]" />
              <span>/feed/podcast.xml</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/feed/clips.xml"
              target="_blank"
              rel="noreferrer"
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1 hover:border-sky-400"
            >
              <Rss className="w-3 h-3 text-sky-400" />
              <span>/feed/clips.xml</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Clip to atomize"
          value={clipId}
          onChange={(e) => setClipId(e.target.value)}
          className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] min-w-[220px]"
        >
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
          {clips.length === 0 && <option value="demo_clip_01">demo_clip_01</option>}
        </select>

        <select
          aria-label="Disclosure jurisdiction"
          value={jurisdiction}
          onChange={(e) => setJurisdiction(e.target.value as "UK" | "US" | "EU")}
          className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
        >
          <option value="UK">UK ASA (#ad)</option>
          <option value="US">US FTC (#ad)</option>
          <option value="EU">EU Disclosure</option>
        </select>

        <button
          type="button"
          disabled={atomizeMut.isPending}
          onClick={() => void handleAtomize()}
          className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1.5"
        >
          {atomizeMut.isPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Layers className="w-3.5 h-3.5" />
          )}
          <span>Atomize 5 Modalities</span>
        </button>
      </div>

      {pack && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ["video", `1. Short Video (${pack.modalities.shortFormVideo.length})`],
                ["carousels", `2. Carousels (${pack.modalities.carouselsAndDecks.length})`],
                ["community", `3. Community (${pack.modalities.communityBroadcasts.length})`],
                ["seo", "4. Search & SEO"],
                ["podcast", "5. Audio / Podcast RSS"],
              ] as Array<[ModalityTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-8 px-3 rounded-xs border text-xs font-semibold ${
                  tab === id
                    ? "bg-[#E1392B] border-[#E1392B] text-white"
                    : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "video" && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs">
              {pack.modalities.shortFormVideo.map((v) => (
                <div
                  key={v.platform}
                  className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
                >
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#E1392B]">{v.platform}</span>
                    <span className="text-[#10B981]">{v.aspectRatio}</span>
                  </div>
                  <div className="font-semibold">{v.hook}</div>
                  <div className="text-[11px] text-slate-500">{v.complianceNote}</div>
                  <div className="font-mono text-[10px] text-sky-400">CTA: {v.ctaLink}</div>
                </div>
              ))}
            </div>
          )}

          {tab === "carousels" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {pack.modalities.carouselsAndDecks.map((c) => (
                <div
                  key={c.format}
                  className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5"
                >
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#10B981]">{c.format}</span>
                    <span>{c.aspectRatio}</span>
                  </div>
                  <div className="font-semibold">{c.coverHeadline}</div>
                  <ul className="list-disc pl-4 text-[11px] text-slate-500 space-y-0.5">
                    {c.slides.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <div className="font-mono text-[10px] text-[#E1392B]">{c.ctaSlide}</div>
                </div>
              ))}
            </div>
          )}

          {tab === "community" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {pack.modalities.communityBroadcasts.map((b) => (
                <div
                  key={b.channel}
                  className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
                >
                  <div className="font-mono text-[10px] font-bold text-[#10B981]">{b.channel}</div>
                  <div className="font-semibold">{b.subjectOrHeader}</div>
                  <p className="text-[11px] text-slate-500 whitespace-pre-wrap">{b.messageBody}</p>
                </div>
              ))}
            </div>
          )}

          {tab === "seo" && (
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1">
                <div className="font-mono text-[10px] text-[#10B981] font-bold">
                  SEO ARTICLE ({pack.modalities.searchAndSeo.seoBlogArticle.targetPlatforms.join(", ")})
                </div>
                <div className="font-semibold">{pack.modalities.searchAndSeo.seoBlogArticle.title}</div>
                <pre className="text-[11px] text-slate-500 whitespace-pre-wrap font-mono">
                  {pack.modalities.searchAndSeo.seoBlogArticle.markdownBody}
                </pre>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1">
                  <div className="font-mono text-[10px] text-sky-400 font-bold">QUORA / REDDIT VALUE BRIEF</div>
                  <div className="font-semibold">{pack.modalities.searchAndSeo.quoraRedditBrief.questionAngle}</div>
                  <div className="text-[11px] text-slate-500">{pack.modalities.searchAndSeo.quoraRedditBrief.valueAnswer}</div>
                </div>
                <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1">
                  <div className="font-mono text-[10px] text-[#F59E0B] font-bold">GOOGLE BUSINESS PROFILE UPDATE</div>
                  <div className="font-semibold">{pack.modalities.searchAndSeo.googleBusinessProfileUpdate.headline}</div>
                  <div className="text-[11px] text-slate-500">{pack.modalities.searchAndSeo.googleBusinessProfileUpdate.summary}</div>
                </div>
              </div>
            </div>
          )}

          {tab === "podcast" && (
            <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5 text-xs">
              <div className="font-mono text-[10px] text-[#10B981] font-bold">MICRO-PODCAST EPISODE METADATA</div>
              <div className="font-semibold">{pack.modalities.audioMicroPodcast.episodeTitle}</div>
              <p className="text-[11px] text-slate-500">{pack.modalities.audioMicroPodcast.showNotes}</p>
              <div className="font-mono text-[10px] text-sky-400">
                Chapters: {pack.modalities.audioMicroPodcast.chapters.join(" · ")}
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                RSS Feed: {pack.modalities.audioMicroPodcast.podcastFeedUrl}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
