import { lazy, Suspense, useEffect, useState } from "react";
import { useUiStore } from "../../stores/uiStore";
import {
  useChannelFleetQuery,
  usePublishQueueQuery,
  useSyndicationRulesQuery,
} from "../../api/distribution";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { ChannelFleetSubView } from "./ChannelFleetSubView";
import { PlatformExpansionSubView } from "./PlatformExpansionSubView";
import { PublishQueueSubView } from "./PublishQueueSubView";
import { SyndicationSubView } from "./SyndicationSubView";

const ProviderBridgeAtomizerSubView = lazy(() =>
  import("./ProviderBridgeAtomizerSubView").then((m) => ({
    default: m.ProviderBridgeAtomizerSubView,
  }))
);

type PublishSubViewId = "queue" | "syndication" | "expansion" | "fleet" | "providers";

export function PublishWorkspace() {
  const storeSubView = useUiStore((s) => s.activeSubView);
  const [subView, setSubView] = useState<PublishSubViewId>("queue");
  useEffect(() => {
    if (
      storeSubView === "queue" ||
      storeSubView === "syndication" ||
      storeSubView === "expansion" ||
      storeSubView === "fleet" ||
      storeSubView === "providers"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);

  const queueQuery = usePublishQueueQuery(true);
  const synQuery = useSyndicationRulesQuery(true);
  const fleetQuery = useChannelFleetQuery(true);

  const items = queueQuery.data?.items || [];
  const rules = synQuery.data?.rules || [];
  const channels = fleetQuery.data?.channels || [];
  const clips = items.map((i) => i.clip);

  const scheduledCount = items.filter((i) => i.clip.publishStatus === "scheduled").length;
  const publishedCount = items.filter((i) => i.clip.publishStatus === "published").length;
  const compliancePassCount = items.filter((i) => i.compliance.passed).length;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="07 · Publish & Fleet"
        title="Publish Desk, Flip-Direction Syndication & 12-Platform Fleet"
        subtitle="Compliance-guarded publish calendar, IG Trial Reel -> Outward watermark-free syndication, 12-platform metadata expansion, and 12-locale fleet."
        metaItems={[
          { label: `${scheduledCount} SCHEDULED`, emphasis: "default" },
          { label: `${publishedCount} PUBLISHED`, emphasis: "emerald" },
          { label: `${channels.length} FLEET CHANNELS`, emphasis: "crimson" },
        ]}
      />

      <StudioKpiStrip
        items={[
          {
            id: "queue-size",
            label: "Publish Queue Items",
            value: String(items.length),
            subtext: `${scheduledCount} scheduled · ${publishedCount} live`,
            tone: "default",
          },
          {
            id: "compliance-rate",
            label: "Compliance Pre-Flight Pass",
            value: `${compliancePassCount}/${items.length}`,
            subtext: "Duration split, >60s Content ID & ASA/FTC disclosure",
            tone: compliancePassCount === items.length ? "emerald" : "amber",
          },
          {
            id: "flip-rules",
            label: "Flip-Direction Rules",
            value: String(rules.filter((r) => r.flipDirection && r.enabled).length),
            subtext: "IG Trial Reels -> Graduate Winner -> Outward",
            tone: "crimson",
          },
          {
            id: "fleet-cap",
            label: "Fleet Daily Post Capacity",
            value: `${channels.reduce((s, c) => s + c.dailyPostCap, 0)}/day`,
            subtext: `${channels.length} channels across 12-locale tracks`,
            tone: "emerald",
          },
        ]}
      />

      <StudioSubNavBar<PublishSubViewId>
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "queue", label: "Publish Queue & Calendar", count: items.length },
          { id: "syndication", label: "Flip-Direction Syndication", count: rules.length },
          { id: "expansion", label: "12-Platform Expansion" },
          { id: "fleet", label: "12-Locale Channel Fleet", count: channels.length },
          { id: "providers", label: "30+ Providers & Atomizer" },
        ]}
      />

      <div className="flex-1">
        {subView === "queue" && <PublishQueueSubView items={items} />}
        {subView === "syndication" && <SyndicationSubView rules={rules} clips={clips} />}
        {subView === "expansion" && <PlatformExpansionSubView clips={clips} />}
        {subView === "fleet" && <ChannelFleetSubView channels={channels} clips={clips} />}
        {subView === "providers" && (
          <Suspense fallback={<div className="p-6 text-xs font-mono text-slate-500">Loading 30+ Provider Bridge...</div>}>
            <ProviderBridgeAtomizerSubView clips={clips} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
