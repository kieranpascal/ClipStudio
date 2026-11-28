import {
  ArrowDown,
  ArrowUp,
  Download,
  Layers,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { CarouselPreset, CarouselSlide, ClipRecord } from "../../../shared/types";
import {
  useCarouselsQuery,
  useExportCarouselMutation,
  useGenerateCarouselMutation,
  useUpdateCarouselMutation,
} from "../../api/studio";
import { useUiStore } from "../../stores/uiStore";

const CAROUSEL_PRESETS: Array<{ id: CarouselPreset; label: string; styleClass: string }> = [
  { id: "tweet", label: "Tweet Card", styleClass: "bg-[#0E1117] border-sky-500/40" },
  { id: "imessage", label: "iMessage", styleClass: "bg-[#0B1120] border-[#10B981]/40" },
  { id: "notebook", label: "Notebook", styleClass: "bg-[#18140F] border-[#F59E0B]/40" },
  { id: "data_card", label: "Data Card", styleClass: "bg-[#151922] border-[#E1392B]/50" },
  { id: "checklist", label: "Checklist", styleClass: "bg-[#0B0E14] border-[#10B981]/50" },
];

export function CarouselStudioSubView() {
  const [topic, setTopic] = useState("");
  const [niche, setNiche] = useState("tech-ai");
  const [preset, setPreset] = useState<CarouselPreset>("data_card");
  const [slideCount, setSlideCount] = useState(6);
  const [ctaText, setCtaText] = useState("Save this post & tap the link in bio (#ad)");
  const [activeId, setActiveId] = useState<string>("");
  const [slides, setSlides] = useState<CarouselSlide[]>([]);
  const [exportMp4, setExportMp4] = useState(false);

  const { pushToast } = useUiStore();
  const carouselsQuery = useCarouselsQuery();
  const generateMut = useGenerateCarouselMutation();
  const updateMut = useUpdateCarouselMutation();
  const exportMut = useExportCarouselMutation();

  const carousels: ClipRecord[] = carouselsQuery.data?.carousels || [];
  const activeCarousel =
    carousels.find((c) => c.id === activeId) || carousels[0] || null;

  useEffect(() => {
    if (!activeCarousel) return;
    setActiveId(activeCarousel.id);
    const loaded = Array.isArray(activeCarousel.carouselSlides)
      ? (activeCarousel.carouselSlides as CarouselSlide[])
      : [];
    setSlides(loaded);
    const savedPreset = (activeCarousel.layout as Record<string, unknown> | null)
      ?.carouselPreset as CarouselPreset | undefined;
    if (savedPreset) setPreset(savedPreset);
  }, [activeCarousel?.id]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim()) return;
    const res = await generateMut.mutateAsync({
      topic: topic.trim(),
      niche,
      preset,
      slideCount,
      ctaText,
    });
    setActiveId(res.clip.id);
    setSlides(res.slides);
    setTopic("");
    pushToast({
      title: `Generated ${res.slides.length}-Slide 4:5 Carousel`,
      detail: `${res.clip.title} (${preset})`,
      tone: "emerald",
    });
  }

  function updateSlide(idx: number, patch: Partial<CarouselSlide>) {
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  }

  function moveSlide(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSlides(copy.map((s, i) => ({ ...s, index: i + 1 })));
  }

  function addSlide() {
    if (slides.length >= 10) return;
    const insertIdx = Math.max(1, slides.length - 1);
    const next: CarouselSlide = {
      id: `sld_${Date.now().toString(36)}`,
      index: insertIdx + 1,
      eyebrow: `STEP ${insertIdx}`,
      headline: "New Tactical Breakdown",
      body: "Add concise proof metric or concrete creator action.",
      footerNote: "@clipstudio",
      accentColor: "#E1392B",
      isCtaSlide: false,
    };
    const copy = [...slides];
    copy.splice(insertIdx, 0, next);
    setSlides(copy.map((s, i) => ({ ...s, index: i + 1 })));
  }

  function removeSlide(idx: number) {
    if (slides.length <= 5) return;
    setSlides((prev) =>
      prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, index: i + 1 }))
    );
  }

  const themeMeta =
    CAROUSEL_PRESETS.find((p) => p.id === preset) || CAROUSEL_PRESETS[3];

  return (
    <div className="p-5 space-y-5">
      <form
        onSubmit={handleGenerate}
        className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
              TIKTOK &amp; IG 4:5 PHOTO CAROUSEL BUILDER (1080×1350)
            </div>
            <div className="font-display text-sm font-bold">
              Generate 5–10 Save-Optimized Carousel Slides with Final CTA Slide
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {CAROUSEL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`h-7 px-2.5 rounded-xs border text-[11px] font-semibold ${
                  preset === p.id
                    ? "bg-[#E1392B] border-[#E1392B] text-white"
                    : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Carousel topic (e.g. 6-step local FFmpeg render workflow)..."
            className="md:col-span-2 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="tech-ai">tech-ai</option>
            <option value="finance">finance</option>
            <option value="gaming">gaming</option>
            <option value="podcasts">podcasts</option>
          </select>
          <input
            type="number"
            min={5}
            max={10}
            value={slideCount}
            onChange={(e) => setSlideCount(Math.max(5, Math.min(10, Number(e.target.value) || 6)))}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            title="Slide count (5-10)"
          />
          <input
            type="text"
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            placeholder="Final save-for-later CTA..."
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={generateMut.isPending}
            className="h-9 px-3.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {generateMut.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Generate Deck</span>
          </button>
        </div>
      </form>

      {activeCarousel && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#E1392B]" />
              <select
                aria-label="Select carousel deck"
                value={activeCarousel.id}
                onChange={(e) => setActiveId(e.target.value)}
                className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold"
              >
                {carousels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({Array.isArray(c.carouselSlides) ? c.carouselSlides.length : 0} slides)
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={slides.length >= 10}
                onClick={addSlide}
                className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Add Slide</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                <input
                  type="checkbox"
                  checked={exportMp4}
                  onChange={(e) => setExportMp4(e.target.checked)}
                  className="accent-[#E1392B]"
                />
                <span>+ Slideshow MP4</span>
              </label>
              <button
                type="button"
                disabled={updateMut.isPending}
                onClick={async () => {
                  await updateMut.mutateAsync({
                    clipId: activeCarousel.id,
                    preset,
                    slides,
                  });
                  pushToast({ title: "Carousel slides saved", tone: "emerald" });
                }}
                className="h-8 px-3 rounded-xs bg-[#10B981] text-white font-semibold inline-flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Slides</span>
              </button>
              <button
                type="button"
                disabled={exportMut.isPending}
                onClick={async () => {
                  const res = await exportMut.mutateAsync({
                    clipId: activeCarousel.id,
                    preset,
                    exportSlideshowMp4: exportMp4,
                  });
                  pushToast({
                    title: `Exported ${res.slideCount} 1080×1350 Slides`,
                    detail: `ZIP asset: ${res.zipAssetId}`,
                    tone: "emerald",
                  });
                }}
                className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
              >
                {exportMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Export PNG/SVG ZIP</span>
              </button>
            </div>
          </div>

          {exportMut.data && (
            <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-[#10B981]">
                Exported {exportMut.data.slideCount} slides ({exportMut.data.width}×{exportMut.data.height})
              </span>
              <a
                href={`/api/studio/assets/${exportMut.data.zipAssetId}/file`}
                download={`${activeCarousel.id}_carousel.zip`}
                className="px-2.5 py-1 rounded-xs bg-[#10B981] text-white font-semibold"
              >
                Download ZIP
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                className={`rounded-xs border p-4 space-y-2.5 text-white ${themeMeta.styleClass}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="text-[#E1392B] font-bold">
                    SLIDE {idx + 1} / {slides.length} {slide.isCtaSlide ? "· CTA" : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => moveSlide(idx, -1)} aria-label="Move up">
                      <ArrowUp className="w-3.5 h-3.5 hover:text-white" />
                    </button>
                    <button type="button" onClick={() => moveSlide(idx, 1)} aria-label="Move down">
                      <ArrowDown className="w-3.5 h-3.5 hover:text-white" />
                    </button>
                    <button
                      type="button"
                      disabled={slides.length <= 5}
                      onClick={() => removeSlide(idx)}
                      aria-label="Delete slide"
                      className="disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5 hover:text-[#E1392B]" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={slide.eyebrow || ""}
                  onChange={(e) => updateSlide(idx, { eyebrow: e.target.value })}
                  placeholder="Eyebrow"
                  className="w-full h-7 px-2 rounded-xs bg-black/30 border border-[#252C3B] font-mono text-[11px] text-[#E1392B]"
                />
                <input
                  type="text"
                  value={slide.headline}
                  onChange={(e) => updateSlide(idx, { headline: e.target.value })}
                  className="w-full h-8 px-2 rounded-xs bg-black/30 border border-[#252C3B] font-display text-sm font-bold"
                />
                <textarea
                  rows={3}
                  value={slide.body}
                  onChange={(e) => updateSlide(idx, { body: e.target.value })}
                  className="w-full p-2 rounded-xs bg-black/30 border border-[#252C3B] text-xs text-slate-200"
                />
                <input
                  type="text"
                  value={slide.footerNote || ""}
                  onChange={(e) => updateSlide(idx, { footerNote: e.target.value })}
                  placeholder="Footer / CTA note"
                  className="w-full h-7 px-2 rounded-xs bg-black/30 border border-[#252C3B] font-mono text-[10px] text-slate-400"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
