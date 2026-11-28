import type { ClipRecord } from "../../../shared/types";
import { OmnibusAtomizerPanel } from "./OmnibusAtomizerPanel";
import { ProviderBridgeCard } from "./ProviderBridgeCard";

export function ProviderBridgeAtomizerSubView({ clips }: { clips: ClipRecord[] }) {
  return (
    <div className="p-5 space-y-5">
      <ProviderBridgeCard clips={clips} />
      <OmnibusAtomizerPanel clips={clips} />
    </div>
  );
}
