import { ExternalLink, Loader2 } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { useUiStore } from "../../stores/uiStore";
import {
  useAttributionsQuery,
  useBountiesQuery,
  useCloakedLinksQuery,
  useOffersQuery,
} from "../../api/affiliates";
import {
  useEmailSequencesQuery,
  useLandingPagesQuery,
  useSandboxInboxQuery,
} from "../../api/funnels";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { BridgePagesSubView } from "./BridgePagesSubView";
import { ClippingBountiesSubView } from "./ClippingBountiesSubView";
import { CloakerAttributionSubView } from "./CloakerAttributionSubView";
import { EmailSequencesSubView } from "./EmailSequencesSubView";
import { EpcLeaderboardPanel } from "./EpcLeaderboardPanel";
import { OffersVaultSubView } from "./OffersVaultSubView";
import { SponsorsMediaKitSubView } from "./SponsorsMediaKitSubView";

const AutopilotHubSubView = lazy(() =>
  import("./autopilot/AutopilotHubSubView").then((m) => ({ default: m.AutopilotHubSubView }))
);

type AffiliatesSubViewId =
  | "vault"
  | "autopilot"
  | "leaderboard"
  | "bounties"
  | "cloaker"
  | "bridge"
  | "email"
  | "sponsors";

export function AffiliatesWorkspace() {
  const storeSubView = useUiStore((s) => s.activeSubView);
  const [subView, setSubView] = useState<AffiliatesSubViewId>("vault");
  useEffect(() => {
    if (
      storeSubView === "vault" ||
      storeSubView === "autopilot" ||
      storeSubView === "leaderboard" ||
      storeSubView === "bounties" ||
      storeSubView === "cloaker" ||
      storeSubView === "bridge" ||
      storeSubView === "email" ||
      storeSubView === "sponsors"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);
  const offersQuery = useOffersQuery();
  const bountiesQuery = useBountiesQuery();
  const linksQuery = useCloakedLinksQuery();
  const pagesQuery = useLandingPagesQuery();
  const seqQuery = useEmailSequencesQuery();
  const inboxQuery = useSandboxInboxQuery();
  const attrQuery = useAttributionsQuery();

  const offersData = offersQuery.data;
  const bountiesData = bountiesQuery.data;
  const offers = offersData?.offers || [];
  const sequences = seqQuery.data?.sequences || [];
  const linksCount = linksQuery.data?.links.length || 0;
  const pagesCount = pagesQuery.data?.pages.length || 0;
  const deliveriesCount = inboxQuery.data?.deliveries.length || 0;
  const netRev = attrQuery.data?.summary.netRevenueUsd || 0;
  const clicks = attrQuery.data?.summary.clicks || 0;
  const conversions = attrQuery.data?.summary.conversions || 0;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="05 · Affiliates & Funnels"
        title="Dual-Track Monetization, Bounties, /go & /lp Funnels"
        subtitle="Evergreen Recurring LTV vs Quick-Trend CPA, Paid Clipping Bounties, ASIN/SKU tagging, live /go/:slug cloaker, /lp/:slug bridge opt-ins, Sandbox drip engine & /mediakit."
        metaItems={[
          { label: `${offers.length} OFFERS`, emphasis: "default" },
          { label: `${bountiesData?.bounties.length || 0} BOUNTIES`, emphasis: "crimson" },
          { label: `$${netRev.toFixed(2)} LIVE NET`, emphasis: "emerald" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <DataExportButton entity="offers" label="Offers" />
            <a
              href="/mediakit"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#10B981]"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Live /mediakit</span>
            </a>
          </div>
        }
      />

      <StudioKpiStrip
        items={[
          {
            id: "evergreen-ltv",
            label: "Avg Evergreen 12m LTV",
            value: `$${(offersData?.summary.avg12mLtvUsd || 0).toFixed(0)}`,
            subtext: `${offersData?.summary.evergreenCount || 0} recurring · ${offersData?.summary.commerceTaggedCount || 0} ASIN/SKU tagged`,
            tone: "emerald",
          },
          {
            id: "bounty-pool",
            label: "Active Bounty Pools",
            value: `$${(bountiesData?.summary.remainingPoolUsd || 0).toLocaleString()}`,
            subtext: `${bountiesData?.summary.activeCount || 0} active · $${(bountiesData?.summary.totalEarnedUsd || 0).toFixed(2)} earned`,
            tone: "amber",
          },
          {
            id: "funnel-pulse",
            label: "Live /go & /lp Traffic",
            value: `${clicks} clicks`,
            subtext: `${linksCount} /go links · ${pagesCount} /lp pages · ${deliveriesCount} emails`,
            tone: "default",
          },
          {
            id: "net-attributed",
            label: "Attributed Net Revenue",
            value: `$${netRev.toFixed(2)}`,
            subtext: `${conversions} verified conversions (S2S + Coupon + CSV)`,
            tone: "crimson",
          },
        ]}
      />

      <StudioSubNavBar<AffiliatesSubViewId>
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "vault", label: "Dual-Track Vault", count: offers.length },
          { id: "autopilot", label: "Autopilot & EV" },
          { id: "leaderboard", label: "EPC & LTV Leaderboard" },
          { id: "bounties", label: "Clipping Bounties", count: bountiesData?.bounties.length || 0 },
          { id: "cloaker", label: "/go & Attribution", count: linksCount },
          { id: "bridge", label: "Bridge Pages (/lp)", count: pagesCount },
          { id: "email", label: "Email & Sandbox", count: deliveriesCount },
          { id: "sponsors", label: "Sponsors & Media Kit" },
        ]}
      />

      <div className="flex-1">
        {offersQuery.isLoading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
            <span>Loading Affiliates &amp; Funnels Desk...</span>
          </div>
        ) : (
          <>
            {subView === "vault" && <OffersVaultSubView data={offersData} />}
            {subView === "autopilot" && (
              <Suspense
                fallback={
                  <div className="p-8 text-xs font-mono text-slate-500">
                    Loading Autopilot &amp; EV Engine...
                  </div>
                }
              >
                <AutopilotHubSubView
                  offers={offers}
                  bounties={bountiesData?.bounties || []}
                />
              </Suspense>
            )}
            {subView === "leaderboard" && <EpcLeaderboardPanel />}
            {subView === "bounties" && <ClippingBountiesSubView data={bountiesData} />}
            {subView === "cloaker" && <CloakerAttributionSubView offers={offers} />}
            {subView === "bridge" && <BridgePagesSubView offers={offers} sequences={sequences} />}
            {subView === "email" && <EmailSequencesSubView />}
            {subView === "sponsors" && <SponsorsMediaKitSubView />}
          </>
        )}
      </div>
    </div>
  );
}
