import { ArrowLeft, Loader2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import type { ClipRecord } from "../../../shared/types";
import { useClipsQuery, useStudioCapabilitiesQuery } from "../../api/studio";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { type StudioSubViewId, useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { CarouselStudioSubView } from "./CarouselStudioSubView";
import { CutStudioSubView } from "./CutStudioSubView";
import { LongFormSubView } from "./LongFormSubView";
import { MediaBinSubView } from "./MediaBinSubView";
import { TemplatesAlignmentSubView } from "./TemplatesAlignmentSubView";
import { VodSlicerSubView } from "./VodSlicerSubView";

export function StudioWorkspace() {
  const {
    selectedClipId,
    activeSubView,
    setSelectedClipId,
    setActiveSubView,
  } = useStudioStore();
  const { selectedEntity, activeSubView: uiSubView, setSelectedEntity, setActiveWorkspace } =
    useUiStore();

  const clipsQuery = useClipsQuery();
  const capsQuery = useStudioCapabilitiesQuery();
  const clips = clipsQuery.data?.clips || [];

  useEffect(() => {
    if (
      uiSubView === "media-bin" ||
      uiSubView === "cut-studio" ||
      uiSubView === "carousel" ||
      uiSubView === "vod" ||
      uiSubView === "long-form" ||
      uiSubView === "templates"
    ) {
      setActiveSubView(uiSubView);
    }
  }, [uiSubView, setActiveSubView]);

  useEffect(() => {
    if (selectedEntity?.type === "clip" && selectedEntity.id) {
      setSelectedClipId(selectedEntity.id);
    }
  }, [selectedEntity?.id, selectedEntity?.type, setSelectedClipId]);

  const activeClip = useMemo(() => {
    if (selectedClipId) {
      const found = clips.find((c) => c.id === selectedClipId);
      if (found) return found;
    }
    return clips[0] || null;
  }, [clips, selectedClipId]);

  const handleOpenClipInCutStudio = (clip: ClipRecord) => {
    setSelectedClipId(clip.id);
    setSelectedEntity({ id: clip.id, type: "clip", label: clip.title });
    setActiveSubView("cut-studio");
  };

  const approvedCount = clips.filter((c) => c.qaStatus === "approved").length;
  const carouselCount = clips.filter((c) => c.contentFormat === "carousel_4x5").length;
  const probe = capsQuery.data?.renderProbe;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="03 · Content Studio"
        title="Modular Broadcast Production Studio"
        subtitle="9:16 Cut Studio, Native Local FFmpeg Render Core, 4:5 Carousel Builder, Trial Reels 3-Hook Generator, Pre-Publish Compliance Guard, VOD Slicer, and 10m+ Long-Form Graduation."
        metaItems={[
          { label: `${clips.length} CLIPS IN BIN`, emphasis: "default" },
          {
            label: probe ? `ENCODER ${probe.verifiedEncoder.toUpperCase()}` : "PROBING FFMPEG",
            emphasis: "emerald",
          },
          { label: `${carouselCount} CAROUSELS`, emphasis: "crimson" },
        ]}
        actions={
          selectedClipId ? (
            <button
              type="button"
              onClick={() => setActiveWorkspace("research")}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs font-semibold inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Research</span>
            </button>
          ) : undefined
        }
      />

      <StudioKpiStrip
        items={[
          {
            id: "bin-total",
            label: "Studio Media Bin",
            value: String(clips.length),
            subtext: `${approvedCount} QA approved · ${carouselCount} 4:5 carousels`,
            tone: "default",
          },
          {
            id: "render-core",
            label: "Local FFmpeg Core",
            value: probe?.verifiedEncoder || "—",
            subtext: probe?.hasLibass ? "libass + ebur128 + whisper ready" : "Probing encoders...",
            tone: "emerald",
          },
          {
            id: "active-clip",
            label: "Active Cut Target",
            value: activeClip ? `${activeClip.durationSec}s` : "None",
            subtext: activeClip ? activeClip.title : "Select a clip from Media Bin",
            tone: "crimson",
          },
          {
            id: "hook-score",
            label: "Active Hook Grade",
            value:
              typeof (activeClip?.hookGrade as Record<string, unknown> | null)?.overallScore === "number"
                ? `${(activeClip?.hookGrade as Record<string, unknown>).overallScore}/100`
                : "Ungraded",
            subtext: "Run Hook Grader or Trial Reels 3-Hook split",
            tone: "amber",
          },
        ]}
      />

      <StudioSubNavBar<StudioSubViewId>
        value={activeSubView}
        onChange={setActiveSubView}
        tabs={[
          { id: "media-bin", label: "Media Bin & QA", count: clips.length },
          { id: "cut-studio", label: "9:16 Cut Studio" },
          { id: "carousel", label: "4:5 Carousel Builder", count: carouselCount },
          { id: "vod", label: "VOD Slicer" },
          { id: "long-form", label: "Faceless & 10m+ Long-Form" },
          { id: "templates", label: "Templates & Asset Alignment" },
        ]}
      />

      <div className="flex-1">
        {clipsQuery.isLoading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
            <span>Loading Content Studio...</span>
          </div>
        ) : (
          <>
            {activeSubView === "media-bin" && (
              <MediaBinSubView clips={clips} onOpenClip={handleOpenClipInCutStudio} />
            )}
            {activeSubView === "cut-studio" && (
              <CutStudioSubView
                clips={clips}
                activeClip={activeClip}
                onSelectClip={(id) => {
                  setSelectedClipId(id);
                  const found = clips.find((c) => c.id === id);
                  if (found) setSelectedEntity({ id: found.id, type: "clip", label: found.title });
                }}
              />
            )}
            {activeSubView === "carousel" && <CarouselStudioSubView />}
            {activeSubView === "vod" && (
              <VodSlicerSubView clips={clips} onOpenClip={handleOpenClipInCutStudio} />
            )}
            {activeSubView === "long-form" && (
              <LongFormSubView clips={clips} onOpenClip={handleOpenClipInCutStudio} />
            )}
            {activeSubView === "templates" && (
              <TemplatesAlignmentSubView
                clips={clips}
                activeClip={activeClip}
                onSelectClip={setSelectedClipId}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
