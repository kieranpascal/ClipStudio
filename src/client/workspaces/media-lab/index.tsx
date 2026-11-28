import { useEffect, useState } from "react";
import { useUiStore } from "../../stores/uiStore";
import { useAiLabBudgetQuery, useVaultAssetsQuery } from "../../api/mediaLab";
import { useClipsQuery } from "../../api/studio";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { useStudioStore } from "../../stores/studioStore";
import { AssetVaultSubView } from "./AssetVaultSubView";
import { AudioLabSubView } from "./AudioLabSubView";
import { ChatVoiceSubView } from "./ChatVoiceSubView";
import { VisualGenSubView } from "./VisualGenSubView";

type MediaLabSubViewId = "vault" | "chat-voice" | "visual-gen" | "audio-lab";

export function MediaLabWorkspace() {
  const storeSubView = useUiStore((s) => s.activeSubView);
  const [subView, setSubView] = useState<MediaLabSubViewId>("vault");
  useEffect(() => {
    if (
      storeSubView === "vault" ||
      storeSubView === "chat-voice" ||
      storeSubView === "visual-gen" ||
      storeSubView === "audio-lab"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);
  const { selectedClipId, setSelectedClipId } = useStudioStore();
  const clipsQuery = useClipsQuery();
  const budgetQuery = useAiLabBudgetQuery(true);
  const vaultQuery = useVaultAssetsQuery(true);

  const clips = clipsQuery.data?.clips || [];
  const activeClipId = selectedClipId || clips[0]?.id || "";
  const budget = budgetQuery.data;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="04 · Media & AI Lab"
        title="Asset Discovery Vault & 6-Tool Multimodal AI Lab"
        subtitle="Public-domain/meme vault with 1-click studio injection, $0 local SVG/FFmpeg/WAV/Whisper fallbacks, and ASK-gated paid cloud media."
        metaItems={[
          { label: `${vaultQuery.data?.assets.length ?? 0} VAULT ASSETS`, emphasis: "default" },
          {
            label: `$${(budget?.monthlySpendUsd ?? 0).toFixed(2)} / $${(budget?.monthlySpendCapUsd ?? 25).toFixed(0)} CAP`,
            emphasis: "emerald",
          },
          { label: budget?.lmStudioReachable ? "LM STUDIO ONLINE" : "LOCAL FALLBACK READY", emphasis: "crimson" },
        ]}
      />

      <StudioKpiStrip
        items={[
          {
            id: "budget-remaining",
            label: "Monthly Cloud Budget Remaining",
            value: `$${(budget?.remainingBudgetUsd ?? 25).toFixed(2)}`,
            subtext: `Spent $${(budget?.monthlySpendUsd ?? 0).toFixed(3)} of $${(budget?.monthlySpendCapUsd ?? 25).toFixed(2)} cap`,
            tone: "emerald",
          },
          {
            id: "vault-count",
            label: "Saved Vault & AI Assets",
            value: String(vaultQuery.data?.assets.length ?? 0),
            subtext: "CC0 stock, memes, SVG posters, MP4 & WAV beds",
            tone: "default",
          },
          {
            id: "local-compute",
            label: "Local Inference & FFmpeg",
            value: budget?.lmStudioReachable ? "LM STUDIO + FF" : budget?.ffmpegAvailable ? "FFMPEG READY" : "$0 NATIVE",
            subtext: budget?.lmStudioEndpoint || "http://127.0.0.1:1234/v1",
            tone: "default",
          },
          {
            id: "ask-guard",
            label: "Paid Cloud Media Gate",
            value: "ASK ENFORCED",
            subtext: `Video $${budget?.pricing.videoUsd.toFixed(2) ?? "0.35"} · Lyria $${budget?.pricing.musicUsd.toFixed(2) ?? "0.25"} · Pro Img $${budget?.pricing.imageProUsd.toFixed(2) ?? "0.12"}`,
            tone: "amber",
          },
        ]}
      />

      <StudioSubNavBar<MediaLabSubViewId>
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "vault", label: "Asset Vault & Discovery", count: vaultQuery.data?.assets.length ?? 0 },
          { id: "chat-voice", label: "Chat + Live Voice Producer" },
          { id: "visual-gen", label: "Image & Video Gen" },
          { id: "audio-lab", label: "Transcribe & Lyria Music" },
        ]}
      />

      <div className="flex-1">
        {subView === "vault" && (
          <AssetVaultSubView clips={clips} selectedClipId={activeClipId} onSelectClip={setSelectedClipId} />
        )}
        {subView === "chat-voice" && (
          <ChatVoiceSubView clips={clips} selectedClipId={activeClipId} budget={budget} />
        )}
        {subView === "visual-gen" && (
          <VisualGenSubView clips={clips} selectedClipId={activeClipId} budget={budget} />
        )}
        {subView === "audio-lab" && (
          <AudioLabSubView clips={clips} selectedClipId={activeClipId} onSelectClip={setSelectedClipId} budget={budget} />
        )}
      </div>
    </div>
  );
}
