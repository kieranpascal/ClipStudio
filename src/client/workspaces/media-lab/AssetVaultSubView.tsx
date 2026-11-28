import {
  Bookmark,
  ExternalLink,
  Film,
  Laugh,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ClipRecord, DiscoveredAsset } from "../../../shared/types";
import {
  useDeleteVaultAssetMutation,
  useDiscoverAssetsMutation,
  useInjectVaultAssetMutation,
  useSaveVaultAssetMutation,
  useVaultAssetsQuery,
} from "../../api/mediaLab";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { BeatBrollMatcherCard } from "./BeatBrollMatcherCard";

const PRESET_QUERIES = [
  { label: "Neon City + Shock Memes", query: "neon night city chase and shock reaction meme", niche: "gaming" },
  { label: "GPU Server + Galaxy Brain", query: "gpu server local llm and galaxy brain meme", niche: "tech-ai" },
  { label: "Finance Charts + ROI Spike", query: "stock market candlestick charts and parabolic roi", niche: "finance" },
  { label: "NASA + Mystery Doc CC0", query: "nasa orbital launch rocket and 16mm archive", niche: "faceless-doc" },
];

export function AssetVaultSubView({
  clips,
  selectedClipId,
  onSelectClip,
}: {
  clips: ClipRecord[];
  selectedClipId: string;
  onSelectClip: (clipId: string) => void;
}) {
  const { pushToast, setActiveWorkspace } = useUiStore();
  const { setSelectedClipId, setActiveSubView } = useStudioStore();

  const [query, setQuery] = useState("public domain gpu server neon city and viral reaction memes");
  const [niche, setNiche] = useState("all");
  const [filter, setFilter] = useState<"all" | "stock-footage" | "meme-template">("all");
  const [discovered, setDiscovered] = useState<DiscoveredAsset[]>([]);
  const [brief, setBrief] = useState("");

  const vaultQuery = useVaultAssetsQuery(true);
  const discoverMut = useDiscoverAssetsMutation();
  const saveMut = useSaveVaultAssetMutation();
  const deleteMut = useDeleteVaultAssetMutation();
  const injectMut = useInjectVaultAssetMutation();

  const activeClip = clips.find((c) => c.id === selectedClipId) || clips[0];
  const savedAssets = vaultQuery.data?.assets || [];

  async function handleDiscover(e?: FormEvent, override?: { query: string; niche: string }) {
    if (e) e.preventDefault();
    const q = override?.query || query;
    const n = override?.niche || niche;
    const res = await discoverMut.mutateAsync({ query: q, niche: n, filter });
    setDiscovered(res.assets);
    setBrief(res.brief);
  }

  async function handleSave(asset: DiscoveredAsset) {
    await saveMut.mutateAsync(asset);
    pushToast({ title: "Saved to Asset Vault", detail: asset.title, tone: "emerald" });
  }

  async function handleInject(assetId: string, mode: "single" | "auto-blend-pack" = "single") {
    if (!activeClip) {
      pushToast({ title: "Select a target clip first", tone: "amber" });
      return;
    }
    const res = await injectMut.mutateAsync({ assetId, clipId: activeClip.id, mode });
    setSelectedClipId(res.clip.id);
    pushToast({
      title: `Injected ${res.injectedCues.length} B-Roll cue(s)`,
      detail: `Applied to "${res.clip.title}" in Content Studio`,
      tone: "emerald",
    });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-8 space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Public-Domain & Meme Discovery"
          detail="License-safe CC0 stock cuts & reaction overlays ready for 1-click timeline injection"
          rightSlot={
            activeClip && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Target clip for vault injection"
                  value={activeClip.id}
                  onChange={(e) => onSelectClip(e.target.value)}
                  className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs max-w-[200px]"
                >
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClipId(activeClip.id);
                    setActiveSubView("cut-studio");
                    setActiveWorkspace("studio");
                  }}
                  className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs font-semibold hover:border-[#E1392B]"
                >
                  Open Cut Studio
                </button>
              </div>
            )
          }
        />

        <form onSubmit={(e) => void handleDiscover(e)} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search CC0 stock footage or reaction meme templates..."
              className="w-full h-9 pl-9 pr-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs"
            />
          </div>
          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs"
          >
            <option value="all">All Niches</option>
            <option value="tech-ai">AI & Tech</option>
            <option value="gaming">Gaming</option>
            <option value="finance">Finance</option>
            <option value="faceless-doc">Faceless Doc</option>
          </select>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs"
          >
            <option value="all">All Types</option>
            <option value="stock-footage">Stock Footage</option>
            <option value="meme-template">Meme Templates</option>
          </select>
          <button
            type="submit"
            disabled={discoverMut.isPending}
            className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {discoverMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Discover</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_QUERIES.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setQuery(p.query);
                setNiche(p.niche);
                void handleDiscover(undefined, { query: p.query, niche: p.niche });
              }}
              className="px-2.5 py-1 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] hover:border-[#E1392B]"
            >
              {p.label}
            </button>
          ))}
        </div>

        {brief && (
          <div className="p-3 rounded-xs border border-[#10B981]/30 bg-[#10B981]/10 text-xs text-emerald-700 dark:text-emerald-300">
            {brief}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {discovered.map((asset) => (
            <div
              key={asset.id}
              className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {asset.assetType === "meme-template" ? (
                    <Laugh className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                  ) : (
                    <Film className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  )}
                  <span>{asset.title}</span>
                </div>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-slate-100 dark:bg-[#0E1117] text-slate-500">
                  {asset.license}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{asset.previewNote}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href={asset.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono text-sky-500 inline-flex items-center gap-1 hover:underline"
                >
                  <span>{asset.sourceName}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSave(asset)}
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1 hover:border-[#10B981]"
                  >
                    <Bookmark className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeClip || injectMut.isPending}
                    onClick={() => void handleInject(asset.id, "single")}
                    className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>Auto-Inject</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
          {discovered.length === 0 && (
            <div className="md:col-span-2 p-6 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
              Click Discover or choose a preset above to search public-domain B-roll and meme templates.
            </div>
          )}
        </div>

        <BeatBrollMatcherCard activeClip={activeClip} />
      </section>

      <aside className="xl:col-span-4 space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title={`Saved Vault (${savedAssets.length})`}
          detail="SQLite clip_media_assets"
        />
        <div className="space-y-2 max-h-[560px] overflow-y-auto">
          {savedAssets.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.title}</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {item.assetRole} · {item.license || "Vault"}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => void deleteMut.mutateAsync(item.id)}
                  className="p-1 text-slate-400 hover:text-[#E1392B]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                {item.sourceUrl && (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-mono text-sky-500 truncate hover:underline"
                  >
                    Open Asset
                  </a>
                )}
                <button
                  type="button"
                  disabled={!activeClip || injectMut.isPending}
                  onClick={() => void handleInject(item.id, "auto-blend-pack")}
                  className="h-6 px-2 rounded-xs bg-[#10B981]/15 text-[#10B981] text-[10px] font-mono font-semibold hover:bg-[#10B981]/25"
                >
                  + Inject Pack
                </button>
              </div>
            </div>
          ))}
          {savedAssets.length === 0 && (
            <div className="p-4 text-xs text-slate-500 text-center border border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
              No saved vault or AI-generated assets yet.
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
