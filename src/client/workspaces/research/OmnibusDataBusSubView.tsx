import { FileUp, Flame, Loader2, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { IngestionConnectorType } from "../../../shared/types";
import {
  useCreateOmnibusSourceMutation,
  useImportOpmlMutation,
  useNarrativeClustersQuery,
  useOmnibusSourcesQuery,
  useRunOmnibusIngestMutation,
} from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { SourceRoiLaunchRadarPanel } from "./SourceRoiLaunchRadarPanel";

export function OmnibusDataBusSubView() {
  const pushToast = useUiStore((s) => s.pushToast);
  const sourcesQuery = useOmnibusSourcesQuery(true);
  const clustersQuery = useNarrativeClustersQuery(true);
  const createMut = useCreateOmnibusSourceMutation();
  const opmlMut = useImportOpmlMutation();
  const ingestMut = useRunOmnibusIngestMutation();

  const [name, setName] = useState("");
  const [connectorType, setConnectorType] = useState<IngestionConnectorType>("custom_rss");
  const [urlOrQuery, setUrlOrQuery] = useState("");
  const [opmlXml, setOpmlXml] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sources = sourcesQuery.data?.sources || [];
  const clusters = clustersQuery.data?.clusters || [];

  async function handleAddSource(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await createMut.mutateAsync({
        name: name.trim(),
        connectorType,
        urlOrQuery: urlOrQuery.trim(),
      });
      setName("");
      setUrlOrQuery("");
      pushToast({ title: `Source Added: ${res.source.name}`, tone: "emerald" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add source");
    }
  }

  async function handleOpmlImport() {
    setErrorMsg(null);
    if (!opmlXml.trim()) return;
    try {
      const res = await opmlMut.mutateAsync({ opmlXml });
      setOpmlXml("");
      pushToast({ title: `Imported ${res.importedCount} OPML feed(s)`, tone: "emerald" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "OPML import failed");
    }
  }

  return (
    <div className="p-5 space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Resilient 13-Connector Intelligence Bus & OPML Bulk Import"
          detail="Zero-key starter packs (YouTube Atom, Google News/Trends, HN, Product Hunt, GitHub Releases, Bluesky, Wikipedia, ArXiv) — immune to Reddit public RSS blocks"
          rightSlot={
            <button
              type="button"
              disabled={ingestMut.isPending}
              onClick={async () => {
                const rep = await ingestMut.mutateAsync({ dryRun: true });
                pushToast({
                  title: `Ingested ${rep.itemsIngested} items`,
                  detail: `${rep.clustersUpdated} clusters updated (${rep.breakoutCount} breakout)`,
                  tone: "emerald",
                });
              }}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-xs inline-flex items-center gap-1.5"
            >
              {ingestMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Run Ingest Cycle</span>
            </button>
          }
        />

        <form onSubmit={handleAddSource} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <input
            aria-label="Source name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Source name..."
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <select
            aria-label="Connector type"
            value={connectorType}
            onChange={(e) => setConnectorType(e.target.value as IngestionConnectorType)}
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="custom_rss">Custom HTTPS RSS</option>
            <option value="youtube_atom">YouTube Atom</option>
            <option value="google_news_rss">Google News RSS</option>
            <option value="google_trends_rss">Google Trends RSS</option>
            <option value="hacker_news">Hacker News Algolia</option>
            <option value="product_hunt_rss">Product Hunt RSS</option>
            <option value="github_releases">GitHub Releases</option>
            <option value="bluesky_search">Bluesky Search</option>
            <option value="mastodon_tag">Mastodon Tag</option>
            <option value="wikipedia_spikes">Wikipedia Spikes</option>
            <option value="arxiv_rss">ArXiv RSS</option>
            <option value="substack_rss">Substack RSS</option>
            <option value="platform_changelog">Platform Changelog</option>
          </select>
          <input
            aria-label="Source URL or query"
            required
            value={urlOrQuery}
            onChange={(e) => setUrlOrQuery(e.target.value)}
            placeholder="https://... or search query"
            className="md:col-span-4 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
          <button
            type="submit"
            disabled={createMut.isPending}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Source</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <textarea
            aria-label="OPML XML import"
            rows={2}
            value={opmlXml}
            onChange={(e) => setOpmlXml(e.target.value)}
            placeholder='Paste OPML XML (<opml><body><outline text="AI Feed" xmlUrl="https://example.com/rss.xml"/></body></opml>)'
            className="md:col-span-10 p-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px]"
          />
          <button
            type="button"
            disabled={opmlMut.isPending}
            onClick={() => void handleOpmlImport()}
            className="md:col-span-2 h-full min-h-[38px] px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#10B981] font-semibold inline-flex items-center justify-center gap-1"
          >
            <FileUp className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Import OPML</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2 rounded-xs border border-[#E1392B]/50 bg-[#E1392B]/10 text-xs text-[#E1392B] font-mono">
            {errorMsg}
          </div>
        )}

        <div className="text-[11px] font-mono text-slate-500">
          Configured Sources: {sources.length} ({sources.filter((s) => s.active).length} active)
        </div>
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Cross-Platform Narrative Convergence Clusters"
          detail="Topics surfacing independently across 2+ platforms tag as emerging_2x and 3+ platforms tag as breakout_convergence"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {clusters.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span
                  className={`px-1.5 py-0.5 rounded-xs font-bold ${
                    c.convergenceBadge === "breakout_convergence"
                      ? "bg-[#E1392B]/15 text-[#E1392B]"
                      : c.convergenceBadge === "emerging_2x"
                        ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                        : "bg-slate-500/15 text-slate-400"
                  }`}
                >
                  {c.convergenceBadge}
                </span>
                <span className="text-[#10B981] inline-flex items-center gap-1">
                  <Flame className="w-3 h-3" /> VEL {c.velocityScore}
                </span>
              </div>
              <div className="font-display font-bold text-sm">{c.title}</div>
              <div className="font-mono text-[10px] text-slate-500">
                {c.sourceCount} ecosystem(s): {c.platforms.join(", ")}
              </div>
            </div>
          ))}
          {clusters.length === 0 && (
            <div className="md:col-span-3 p-4 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
              Click <strong>Run Ingest Cycle</strong> above to cluster cross-platform narratives.
            </div>
          )}
        </div>
      </section>

      <SourceRoiLaunchRadarPanel />
    </div>
  );
}
