import { lazy, Suspense, useEffect, useState } from "react";
import type { CounterClipResult } from "../../../shared/types";
import {
  useBuyingIntentInbox,
  useResearchCrawlers,
  useResearchSignals,
} from "../../api/research";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { AudienceCommentsSubView } from "./AudienceCommentsSubView";
import { CommanderDeckSubView } from "./CommanderDeckSubView";
import { CrawlerFeedsSubView } from "./CrawlerFeedsSubView";
import { GapRivalSubView } from "./GapRivalSubView";
import { TrendsNewsSubView } from "./TrendsNewsSubView";

const OmnibusDataBusSubView = lazy(() =>
  import("./OmnibusDataBusSubView").then((m) => ({
    default: m.OmnibusDataBusSubView,
  }))
);

type ResearchSubViewId = "commander" | "gaps" | "comments" | "trends" | "crawlers" | "omnibus";

export function ResearchWorkspace() {
  const { activeSubView: storeSubView, setActiveWorkspace, setSelectedEntity, pushToast } =
    useUiStore();
  const [subView, setSubView] = useState<ResearchSubViewId>("commander");
  const { setSelectedClipId, setActiveSubView: setStudioSubView } = useStudioStore();

  useEffect(() => {
    if (
      storeSubView === "commander" ||
      storeSubView === "gaps" ||
      storeSubView === "comments" ||
      storeSubView === "trends" ||
      storeSubView === "crawlers" ||
      storeSubView === "omnibus"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);

  const signalsQuery = useResearchSignals(true);
  const inboxQuery = useBuyingIntentInbox(true);
  const crawlersQuery = useResearchCrawlers(true);

  const signals = signalsQuery.data?.signals || [];
  const counts = signalsQuery.data?.countsByStage || {
    inbox: 0,
    shortlisted: 0,
    in_production: 0,
    archived: 0,
  };
  const highVelocityCount = signals.filter((s) => s.velocityScore >= 82).length;
  const buyingIntentCount = inboxQuery.data?.comments.length ?? 0;
  const activeCrawlersCount = (crawlersQuery.data?.crawlers || []).filter((c) => c.active).length;

  const handleClipCreated = (result: CounterClipResult) => {
    setSelectedClipId(result.clip.id);
    setStudioSubView("cut-studio");
    setSelectedEntity({
      id: result.clip.id,
      type: "clip",
      label: result.clip.title,
    });
    pushToast({
      title: `Clip created & opened in Studio: ${result.clip.title}`,
      detail: `Hook Mechanic: ${result.hookMechanic}`,
      tone: "emerald",
    });
    setActiveWorkspace("studio", "cut-studio");
  };

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="02 · Research & Intel"
        title="Unified Research & Intelligence Hub"
        subtitle="Zero-duplication Commander Deck, Library Gap & Rival Radar, Format DNA Cloner, Buying-Intent Comment Inbox, TrendPulse, and Scheduled Crawler Feeds."
        metaItems={[
          { label: `${counts.inbox + counts.shortlisted} ACTIVE SIGNALS`, emphasis: "emerald" },
          { label: `${highVelocityCount} HIGH-VELOCITY`, emphasis: "crimson" },
          { label: `${buyingIntentCount} BUYING-INTENT LEADS` },
        ]}
      />

      <StudioKpiStrip
        items={[
          {
            id: "active-signals",
            label: "Active Research Signals",
            value: String(signals.length),
            subtext: `${counts.inbox} inbox · ${counts.shortlisted} shortlisted · ${counts.in_production} in production`,
            tone: "default",
          },
          {
            id: "high-velocity",
            label: "High-Velocity Outliers (>=82)",
            value: String(highVelocityCount),
            subtext: "Ranked across Deep Scan, Gaps & Format DNA",
            tone: "crimson",
          },
          {
            id: "buying-intent",
            label: "Buying-Intent Comment Leads",
            value: String(buyingIntentCount),
            subtext: "Price/link/tool questions matched to /go & /lp",
            tone: "emerald",
          },
          {
            id: "crawler-feeds",
            label: "Scheduled Crawler Feeds",
            value: String(activeCrawlersCount),
            subtext: `${crawlersQuery.data?.recentJobs.length ?? 0} SQLite knowledge_crawl jobs logged`,
            tone: "amber",
          },
        ]}
      />

      <StudioSubNavBar
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "commander", label: "Commander Deck", count: signals.length },
          { id: "gaps", label: "Gap & Rival Radar + Format DNA" },
          { id: "comments", label: "Audience & Comments", count: buyingIntentCount },
          { id: "trends", label: "Trends & News" },
          { id: "crawlers", label: "Crawler Feeds", count: activeCrawlersCount },
          { id: "omnibus", label: "Data Bus & Convergence" },
        ]}
      />

      <div className="flex-1">
        {subView === "commander" && <CommanderDeckSubView onClipCreated={handleClipCreated} />}
        {subView === "gaps" && <GapRivalSubView onClipCreated={handleClipCreated} />}
        {subView === "comments" && <AudienceCommentsSubView onClipCreated={handleClipCreated} />}
        {subView === "trends" && <TrendsNewsSubView onClipCreated={handleClipCreated} />}
        {subView === "crawlers" && <CrawlerFeedsSubView />}
        {subView === "omnibus" && (
          <Suspense fallback={<div className="p-6 text-xs font-mono text-slate-500">Loading Omnibus Data Bus...</div>}>
            <OmnibusDataBusSubView />
          </Suspense>
        )}
      </div>
    </div>
  );
}
