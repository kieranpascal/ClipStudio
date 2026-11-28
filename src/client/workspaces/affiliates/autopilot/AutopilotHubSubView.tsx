import { useState } from "react";
import type { AffiliateOfferRecord, ClippingBountyRecord } from "../../../../shared/types";
import { DmLeadMagnetPanel } from "./DmLeadMagnetPanel";
import { EvMatrixPanel } from "./EvMatrixPanel";
import { MoneyDaemonPanel } from "./MoneyDaemonPanel";
import { RevenueWizardsPanel } from "./RevenueWizardsPanel";
import { SelfHealingUgcPanel } from "./SelfHealingUgcPanel";
import { WatchdogGeoPanel } from "./WatchdogGeoPanel";

type AutopilotSectionId =
  | "ev-matrix"
  | "wizards"
  | "dm-leadmagnet"
  | "watchdog-geo"
  | "self-healing"
  | "daemon";

export function AutopilotHubSubView({
  offers,
  bounties,
}: {
  offers: AffiliateOfferRecord[];
  bounties: ClippingBountyRecord[];
}) {
  const [section, setSection] = useState<AutopilotSectionId>("ev-matrix");

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[#DCE2EC] dark:border-[#252C3B]">
        {(
          [
            ["ev-matrix", "1. EV Matrix"],
            ["wizards", "2. 5 Money Wizards"],
            ["dm-leadmagnet", "3. DM Triggers & /lm"],
            ["watchdog-geo", "4. Watchdog & Geo /go"],
            ["self-healing", "5. Self-Healing & UGC"],
            ["daemon", "6. Money Daemon"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`h-8 px-3 rounded-xs border text-xs font-semibold transition-colors ${
              section === id
                ? "border-[#E1392B] bg-[#E1392B] text-white"
                : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-[#E1392B]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === "ev-matrix" && <EvMatrixPanel />}
      {section === "wizards" && <RevenueWizardsPanel offers={offers} bounties={bounties} />}
      {section === "dm-leadmagnet" && <DmLeadMagnetPanel offers={offers} />}
      {section === "watchdog-geo" && <WatchdogGeoPanel offers={offers} />}
      {section === "self-healing" && <SelfHealingUgcPanel />}
      {section === "daemon" && <MoneyDaemonPanel />}
    </div>
  );
}
