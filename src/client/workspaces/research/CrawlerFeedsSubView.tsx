import { Loader2, Pause, Play, Plus, RefreshCw, Rss, Trash2 } from "lucide-react";
import { useState } from "react";
import type { CrawlerFeedType } from "../../../shared/types";
import {
  useCreateCrawlerMutation,
  useDeleteCrawlerMutation,
  usePatchCrawlerMutation,
  useResearchCrawlers,
  useRunCrawlerMutation,
} from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function CrawlerFeedsSubView() {
  const pushToast = useUiStore((s) => s.pushToast);
  const crawlersQuery = useResearchCrawlers(true);
  const createMutation = useCreateCrawlerMutation();
  const patchMutation = usePatchCrawlerMutation();
  const deleteMutation = useDeleteCrawlerMutation();
  const runMutation = useRunCrawlerMutation();

  const [name, setName] = useState("");
  const [feedType, setFeedType] = useState<CrawlerFeedType>("rss");
  const [target, setTarget] = useState("");
  const [niche, setNiche] = useState("tech-ai");
  const [cadenceHours, setCadenceHours] = useState(6);

  const crawlers = crawlersQuery.data?.crawlers || [];
  const recentJobs = crawlersQuery.data?.recentJobs || [];
  const scheduler = crawlersQuery.data?.scheduler;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !target.trim()) return;
    createMutation.mutate(
      {
        name: name.trim(),
        feedType,
        targetUrlOrQuery: target.trim(),
        niche,
        cadenceHours,
      },
      {
        onSuccess: (res) => {
          setName("");
          setTarget("");
          pushToast({
            title: `Added crawler "${res.crawler.name}"`,
            detail: `Runs every ${res.crawler.cadenceHours}h via knowledge_crawl queue.`,
            tone: "emerald",
          });
        },
      }
    );
  };

  return (
    <div className="p-5 space-y-5">
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Background Knowledge & RSS Crawler Feeds"
          detail={`SQLite JobQueue + Scheduler (${scheduler?.running ? "Running" : "Manual trigger ready"})`}
        />

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Feed name (e.g., Creator Economy RSS)..."
            className="md:col-span-3 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={feedType}
            onChange={(e) => setFeedType(e.target.value as CrawlerFeedType)}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="rss">RSS / Atom URL</option>
            <option value="channel">Channel Watch</option>
            <option value="keyword">Keyword Query</option>
          </select>
          <input
            type="text"
            required
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="RSS URL, @channel, or search phrase..."
            className="md:col-span-3 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="md:col-span-1 h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="tech-ai">tech-ai</option>
            <option value="finance">finance</option>
            <option value="gaming">gaming</option>
          </select>
          <input
            type="number"
            min={1}
            max={168}
            value={cadenceHours}
            onChange={(e) => setCadenceHours(Number(e.target.value) || 6)}
            title="Cadence in hours"
            className="md:col-span-1 h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Feed</span>
          </button>
        </form>

        <div className="space-y-2.5">
          {crawlers.map((feed) => (
            <div
              key={feed.id}
              className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Rss className="w-3.5 h-3.5 text-[#E1392B]" />
                  <span className="font-display font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                    {feed.name}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-slate-200 dark:bg-[#151922] uppercase">
                    {feed.feedType} · {feed.cadenceHours}h
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase ${
                      feed.active ? "text-[#10B981]" : "text-slate-400"
                    }`}
                  >
                    {feed.active ? "ACTIVE" : "PAUSED"}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-500 truncate">
                  {feed.targetUrlOrQuery}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  Last Job: {feed.lastJobId || "never"} · Status: {feed.lastStatus} · Inserted:{" "}
                  <span className="text-[#10B981] font-semibold">{feed.lastInsertedCount}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={runMutation.isPending}
                  onClick={() =>
                    runMutation.mutate(feed.id, {
                      onSuccess: (res) =>
                        pushToast({
                          title: `Crawler "${res.crawler.name}" completed`,
                          detail: `Job ${res.job.id} inserted ${res.crawler.lastInsertedCount} signals into research_signals.`,
                          tone: "emerald",
                        }),
                    })
                  }
                  className="h-8 px-3 rounded-xs bg-[#0B1120] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-[11px] font-semibold inline-flex items-center gap-1.5"
                >
                  {runMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-[#E1392B]" />
                  )}
                  <span>Run Crawl Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchMutation.mutate({ id: feed.id, active: !feed.active })}
                  className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  {feed.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{feed.active ? "Pause" : "Resume"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(feed.id)}
                  className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-500 hover:text-[#E1392B]"
                  title="Delete feed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Crawler Jobs Log */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Recent Knowledge Crawl Jobs (SQLite Queue)"
          detail={`${recentJobs.length} recorded job(s)`}
        />
        {recentJobs.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">
            No crawl jobs executed yet. Click "Run Crawl Now" on any feed above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-[10px] text-slate-500 border-b border-[#DCE2EC] dark:border-[#252C3B]">
                <tr>
                  <th className="py-2 pr-3">JOB ID</th>
                  <th className="py-2 pr-3">STATUS</th>
                  <th className="py-2 pr-3">INSERTED</th>
                  <th className="py-2">UPDATED AT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#252C3B]">
                {recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="py-2 pr-3 text-[#0B1120] dark:text-[#F8FAFC]">{job.id}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={
                          job.status === "completed"
                            ? "text-[#10B981] font-semibold"
                            : job.status === "failed"
                              ? "text-[#E1392B] font-semibold"
                              : "text-[#F59E0B]"
                        }
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">
                      {String(job.result?.insertedCount ?? 0)}
                    </td>
                    <td className="py-2 text-slate-500">{job.updatedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
