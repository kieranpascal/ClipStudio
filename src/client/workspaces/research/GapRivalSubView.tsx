import { Crosshair, Flame, Loader2, Radar, Rocket } from "lucide-react";
import { useState } from "react";
import type { CounterClipResult, GapScanResult } from "../../../shared/types";
import { useCounterClipMutation, useGapScanMutation } from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { FormatDnaClonerPanel } from "./FormatDnaClonerPanel";
import { RivalXrayCrossNichePanel } from "./RivalXrayCrossNichePanel";

interface GapRivalSubViewProps {
  onClipCreated: (result: CounterClipResult) => void;
}

export function GapRivalSubView({ onClipCreated }: GapRivalSubViewProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const launchMissionFromContext = useUiStore((s) => s.launchMissionFromContext);
  const gapMutation = useGapScanMutation();
  const counterClipMutation = useCounterClipMutation();

  const [niche, setNiche] = useState("tech-ai");
  const [freshness, setFreshness] = useState<"24h" | "7d" | "30d">("7d");
  const [channelsText, setChannelsText] = useState("@Fireship, @MKBHD, @TheAIAdvantage, @GrahamStephan");
  const [customQuery, setCustomQuery] = useState("");
  const [gapResult, setGapResult] = useState<GapScanResult | null>(null);

  const [rivalTitle, setRivalTitle] = useState("");
  const [rivalTranscript, setRivalTranscript] = useState("");
  const [rivalPlatform, setRivalPlatform] = useState("YouTube Shorts");

  const handleRunGapScan = (e: React.FormEvent) => {
    e.preventDefault();
    const competitorChannels = channelsText
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
    gapMutation.mutate(
      { niche, freshness, customQuery, competitorChannels },
      {
        onSuccess: (res) => {
          setGapResult(res);
          pushToast({
            title: `Gap & Rival Scan complete (${res.clipsAudited} clips audited)`,
            detail: `${res.libraryGaps.length} library gaps · ${res.competitorGaps.length} rival blindspots`,
            tone: "emerald",
          });
        },
      }
    );
  };

  const handleCreateCounterClip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rivalTitle.trim()) return;
    counterClipMutation.mutate(
      {
        rivalTitle: rivalTitle.trim(),
        rivalTranscript: rivalTranscript.trim(),
        niche,
        platform: rivalPlatform,
      },
      {
        onSuccess: (res) => onClipCreated(res),
        onError: (err) =>
          pushToast({
            title: "Counter-clip failed",
            detail: err instanceof Error ? err.message : "Could not create counter-clip",
            tone: "crimson",
          }),
      }
    );
  };

  return (
    <div className="p-5 space-y-5">
      {/* Gap & Rival Matrix Scanner */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Library Gap Matrix & Competitor Rival Radar"
          detail="Jaccard novelty scoring against SQLite clips + sponsor intelligence"
        />

        <form onSubmit={handleRunGapScan} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <select
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="tech-ai">AI & Tech</option>
            <option value="finance">Finance</option>
            <option value="gaming">Gaming</option>
            <option value="podcasts">Podcasts</option>
          </select>
          <select
            value={freshness}
            onChange={(e) => setFreshness(e.target.value as "24h" | "7d" | "30d")}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7d</option>
            <option value="30d">Last 30d</option>
          </select>
          <input
            type="text"
            value={channelsText}
            onChange={(e) => setChannelsText(e.target.value)}
            placeholder="Rival channels (@Handle1, @Handle2)..."
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder="Optional custom focus..."
            className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={gapMutation.isPending}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {gapMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Radar className="w-3.5 h-3.5" />
            )}
            <span>Scan Gaps</span>
          </button>
        </form>

        {gapResult && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-semibold text-[#10B981]">
                LIBRARY GAPS ({gapResult.libraryGaps.length})
              </div>
              {gapResult.libraryGaps.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#10B981] font-semibold">
                      NOVELTY {g.noveltyPct}% · VEL {g.velocityScore}
                    </span>
                    <span className="text-slate-500">${g.estRpmUsd.toFixed(2)} RPM</span>
                  </div>
                  <div className="font-display font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                    {g.topic}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{g.hookMechanic}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        counterClipMutation.mutate(
                          {
                            signalId: g.signalId,
                            rivalTitle: g.topic,
                            rivalTranscript: g.hookMechanic,
                            niche: g.niche,
                            platform: g.platform,
                            hookMechanic: g.hookMechanic,
                            counterHookBanner: g.counterHookBanner,
                            recommendedTemplate: g.recommendedTemplate,
                            weaknessToExploit: g.weaknessToExploit,
                          },
                          { onSuccess: (res) => onClipCreated(res) }
                        )
                      }
                      className="h-7 px-2.5 rounded-xs bg-[#0B1120] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Flame className="w-3 h-3 text-[#E1392B]" />
                      <span>Create Clip &amp; Open Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchMissionFromContext({
                          prompt: `Exploit library gap "${g.topic}" (${g.hookMechanic})`,
                          nicheFocus: g.niche || niche,
                          sourceLabel: `Library Gap: ${g.topic.slice(0, 44)}`,
                        })
                      }
                      className="h-7 px-2.5 rounded-xs border border-[#E1392B]/50 text-[#E1392B] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Rocket className="w-3 h-3" />
                      <span>Launch Mission</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[11px] font-semibold text-[#F59E0B]">
                RIVAL BLINDSPOTS &amp; SPONSOR INTEL ({gapResult.competitorGaps.length})
              </div>
              {gapResult.competitorGaps.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#F59E0B] font-semibold">
                      {g.competitorChannel} · GAP {g.gapScore}
                    </span>
                    <span className="text-slate-500">${g.estRpmUsd.toFixed(2)} RPM</span>
                  </div>
                  <div className="font-display font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                    {g.topic}
                  </div>
                  {g.sponsorIntel && (
                    <div className="text-[11px] font-mono text-sky-500">{g.sponsorIntel}</div>
                  )}
                  <p className="text-slate-600 dark:text-slate-300">{g.weaknessToExploit}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        counterClipMutation.mutate(
                          {
                            signalId: g.signalId,
                            rivalTitle: g.topic,
                            rivalTranscript: `${g.hookMechanic} ${g.weaknessToExploit}`,
                            rivalChannel: g.competitorChannel || undefined,
                            niche: g.niche,
                            platform: g.platform,
                            hookMechanic: g.hookMechanic,
                            counterHookBanner: g.counterHookBanner,
                            recommendedTemplate: g.recommendedTemplate,
                            weaknessToExploit: g.weaknessToExploit,
                          },
                          { onSuccess: (res) => onClipCreated(res) }
                        )
                      }
                      className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>Spin Up Counter-Clip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchMissionFromContext({
                          prompt: `Counter rival ${g.competitorChannel || ""} on "${g.topic}": exploit ${g.weaknessToExploit}`,
                          nicheFocus: g.niche || niche,
                          sourceLabel: `Rival Gap: ${g.topic.slice(0, 44)}`,
                        })
                      }
                      className="h-7 px-2.5 rounded-xs border border-[#E1392B]/50 text-[#E1392B] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Rocket className="w-3 h-3" />
                      <span>Launch Mission</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Format DNA Cloner */}
      <FormatDnaClonerPanel onClipCreated={onClipCreated} />

      {/* Phase 10A: Rival Monetization X-Ray & Cross-Niche DNA Transfer */}
      <RivalXrayCrossNichePanel onClipCreated={onClipCreated} />

      {/* Direct Competitor Counter-Lab */}
      <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Competitor Counter-Lab (Direct Reverse-Engineer & Clip Spin-Up)"
          detail="Fixes V1 hookMechanic contract — opens Studio with populated hook banner"
        />
        <form onSubmit={handleCreateCounterClip} className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <input
            type="text"
            required
            value={rivalTitle}
            onChange={(e) => setRivalTitle(e.target.value)}
            placeholder="Rival video title or viral hook..."
            className="md:col-span-5 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <select
            value={rivalPlatform}
            onChange={(e) => setRivalPlatform(e.target.value)}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <input
            type="text"
            value={rivalTranscript}
            onChange={(e) => setRivalTranscript(e.target.value)}
            placeholder="Rival opening 10s transcript or pacing notes..."
            className="md:col-span-3 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <button
            type="submit"
            disabled={counterClipMutation.isPending || !rivalTitle.trim()}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {counterClipMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Flame className="w-3.5 h-3.5" />
            )}
            <span>Build Counter-Clip</span>
          </button>
        </form>
      </section>
    </div>
  );
}
