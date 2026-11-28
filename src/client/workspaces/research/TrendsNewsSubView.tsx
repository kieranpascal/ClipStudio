import {
  BookmarkPlus,
  Check,
  Film,
  Flame,
  Loader2,
  Newspaper,
  Pin,
  Plus,
  Radio,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import type { CounterClipResult, TrendItemRecord } from "../../../shared/types";
import {
  useCreateClipFromSignalMutation,
  useNewsActionMutation,
  useResearchNews,
  useResearchTrends,
  useTrendsActionMutation,
} from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

interface TrendsNewsSubViewProps {
  onClipCreated: (result: CounterClipResult) => void;
}

const PRESETS = ["AI & Creator Tools", "Daily Twitch Gaming", "Finance & Side Hustles"];

export function TrendsNewsSubView({ onClipCreated }: TrendsNewsSubViewProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const trendsQuery = useResearchTrends(true);
  const trendsMutation = useTrendsActionMutation();
  const [newsCategory, setNewsCategory] = useState("all");
  const newsQuery = useResearchNews(true, newsCategory);
  const newsMutation = useNewsActionMutation();
  const createClipMutation = useCreateClipFromSignalMutation();

  const [trendFocus, setTrendFocus] = useState("AI & Creator Tools");
  const [newsFocus, setNewsFocus] = useState(
    "YouTube Shorts RPM, TikTok Creator Rewards, AI tools & monetization"
  );

  const trends = trendsQuery.data?.trends || [];
  const newsItems = newsQuery.data?.items || [];

  const handleTurnIntoClip = (signalId: string) => {
    createClipMutation.mutate(signalId, {
      onSuccess: (res) => onClipCreated(res),
      onError: (err) =>
        pushToast({
          title: "Clip creation failed",
          detail: err instanceof Error ? err.message : "Could not create clip",
          tone: "crimson",
        }),
    });
  };

  return (
    <div className="p-5 space-y-5">
      {/* TrendPulse Velocity Radar */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="TrendPulse Velocity Radar"
          detail="Persisted SQLite historical snapshots (deterministic sparklines across reloads)"
          rightSlot={
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTrendFocus(preset);
                    trendsMutation.mutate({ focus: preset });
                  }}
                  className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-mono hover:border-[#E1392B]"
                >
                  {preset}
                </button>
              ))}
            </div>
          }
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            trendsMutation.mutate({ focus: trendFocus });
          }}
          className="flex flex-wrap gap-2 text-xs"
        >
          <input
            type="text"
            value={trendFocus}
            onChange={(e) => setTrendFocus(e.target.value)}
            placeholder="Trend focus..."
            className="flex-1 min-w-[220px] h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={trendsMutation.isPending}
            className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
          >
            {trendsMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Radio className="w-3.5 h-3.5" />
            )}
            <span>Scan Trends</span>
          </button>
        </form>

        {trends.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No TrendPulse snapshots in SQLite yet. Click "Scan Trends" above to record initial velocity snapshots.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {trends.map((topic: TrendItemRecord) => {
              const chartData = topic.history.map((h, i) => ({
                idx: i,
                v: h.velocityScore,
              }));
              return (
                <article
                  key={topic.id}
                  className={`p-3.5 rounded-xs border flex flex-col justify-between gap-2.5 text-xs ${
                    topic.pinned
                      ? "border-[#E1392B] bg-[#E1392B]/[0.04]"
                      : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold uppercase ${
                          topic.heatLevel === "breakout"
                            ? "text-[#E1392B]"
                            : topic.heatLevel === "rising"
                              ? "text-[#F59E0B]"
                              : "text-[#10B981]"
                        }`}
                      >
                        {topic.heatLevel === "breakout" ? (
                          <Flame className="w-3 h-3" />
                        ) : (
                          <TrendingUp className="w-3 h-3" />
                        )}
                        <span>{topic.heatLevel}</span>
                      </span>
                      <span className="font-bold text-[#10B981] tabular-nums">
                        VEL {topic.score}
                      </span>
                    </div>

                    <h4 className="font-display font-bold text-sm text-[#0B1120] dark:text-[#F8FAFC]">
                      {topic.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                      {topic.summary}
                    </p>

                    <div className="h-12 w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <LineChart data={chartData}>
                          <YAxis domain={[0, 100]} hide />
                          <Line
                            type="monotone"
                            dataKey="v"
                            stroke={topic.heatLevel === "breakout" ? "#E1392B" : "#10B981"}
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B]">
                    <button
                      type="button"
                      onClick={() => trendsMutation.mutate({ pinTopicId: topic.id })}
                      className={`h-7 px-2 rounded-xs border text-[10px] font-semibold inline-flex items-center gap-1 ${
                        topic.pinned
                          ? "border-[#E1392B] text-[#E1392B]"
                          : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                      <span>{topic.pinned ? "Pinned" : "Pin"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => trendsMutation.mutate({ trackGameName: topic.title })}
                      className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-semibold inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
                    >
                      {topic.tracked ? <Check className="w-3 h-3 text-[#10B981]" /> : <Plus className="w-3 h-3" />}
                      <span>{topic.tracked ? "Tracked" : "Track"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTurnIntoClip(topic.id)}
                      className="h-7 px-2 rounded-xs bg-[#0B1120] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-[10px] font-semibold inline-flex items-center gap-1 ml-auto"
                    >
                      <Film className="w-3 h-3 text-[#E1392B]" />
                      <span>Brief</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Industry News Digest */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="telemetry"
          title="Creator Economy & Platform News Digest"
          detail="Curated monetization & policy shifts with 1-click Turn Into Brief"
          rightSlot={
            <select
              value={newsCategory}
              onChange={(e) => setNewsCategory(e.target.value)}
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
            >
              <option value="all">All Categories</option>
              <option value="platform-policy">Platform Policy</option>
              <option value="monetization">Monetization</option>
              <option value="ai-tools">AI Tools</option>
              <option value="creator-meta">Creator Meta</option>
            </select>
          }
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            newsMutation.mutate({ focus: newsFocus, category: newsCategory });
          }}
          className="flex flex-wrap gap-2 text-xs"
        >
          <input
            type="text"
            value={newsFocus}
            onChange={(e) => setNewsFocus(e.target.value)}
            className="flex-1 min-w-[220px] h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={newsMutation.isPending}
            className="h-9 px-4 rounded-xs bg-[#0B1120] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] font-semibold inline-flex items-center gap-1.5"
          >
            {newsMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Newspaper className="w-3.5 h-3.5 text-[#E1392B]" />
            )}
            <span>Refresh News</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {newsItems.map((item) => (
            <article
              key={item.id}
              className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col justify-between gap-2.5 text-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                  <span className="uppercase text-[#E1392B] font-semibold">{item.category}</span>
                  <span>{item.sourceName}</span>
                </div>
                <h4 className="font-display font-bold text-sm text-[#0B1120] dark:text-[#F8FAFC]">
                  {item.title}
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">{item.summary}</p>
                <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B] text-[11px]">
                  <span className="font-mono text-[10px] text-[#10B981] block">ACTIONABLE ANGLE</span>
                  {item.actionableAngle}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B]">
                <button
                  type="button"
                  disabled={item.fedToPlaybook || newsMutation.isPending}
                  onClick={() =>
                    newsMutation.mutate(
                      { feedToPlaybookSignalId: item.id },
                      {
                        onSuccess: () =>
                          pushToast({
                            title: "News angle promoted to Playbook",
                            detail: item.actionableAngle,
                            tone: "emerald",
                          }),
                      }
                    )
                  }
                  className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                >
                  <BookmarkPlus className="w-3 h-3 text-[#10B981]" />
                  <span>{item.fedToPlaybook ? "In Playbook" : "Feed Playbook"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTurnIntoClip(item.id)}
                  className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <Film className="w-3 h-3" />
                  <span>Turn Into Brief</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
