import { GitBranch, Play, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EmailSequenceRecord } from "../../../shared/types";
import { useOffersQuery } from "../../api/affiliates";
import {
  useCreateOfferLadderMutation,
  useDeleteOfferLadderMutation,
  useEvaluateOfferLadderMutation,
  useOfferLaddersQuery,
} from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function OfferLadderPanel({ sequences }: { sequences: EmailSequenceRecord[] }) {
  const { pushToast } = useUiStore();
  const offersQuery = useOffersQuery();
  const laddersQuery = useOfferLaddersQuery();
  const createMut = useCreateOfferLadderMutation();
  const evalMut = useEvaluateOfferLadderMutation();
  const delMut = useDeleteOfferLadderMutation();

  const offers = offersQuery.data?.offers || [];
  const ladders = laddersQuery.data?.ladders || [];

  const [name, setName] = useState("Core SaaS -> Day-4 Starter Downsell");
  const [primaryOfferId, setPrimaryOfferId] = useState("");
  const [downsellOfferId, setDownsellOfferId] = useState("");
  const [linkedSequenceId, setLinkedSequenceId] = useState("");
  const [noClickPivotDays, setNoClickPivotDays] = useState(4);

  const effPrimaryId = primaryOfferId || offers[0]?.id || "";
  const effDownsellId = downsellOfferId || offers[1]?.id || offers[0]?.id || "";
  const effSeqId = linkedSequenceId || sequences[0]?.id || "";

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!effPrimaryId || !effDownsellId) return;
    const res = await createMut.mutateAsync({
      name: name.trim() || "Day-4 Downsell Ladder",
      primaryOfferId: effPrimaryId,
      downsellOfferId: effDownsellId,
      linkedSequenceId: effSeqId || null,
      noClickPivotDays,
    });
    pushToast({ title: "Offer Ladder Created", detail: res.ladder.name, tone: "emerald" });
  }

  async function handleEvaluate(ladderId: string) {
    const res = await evalMut.mutateAsync({
      ladderId,
      simulateDaysElapsed: 5,
      liveSend: false,
    });
    pushToast({
      title: "Day-4 Downsell Pivot Evaluated",
      detail: `Scanned ${res.scannedSubscribersCount} subscriber(s), queued ${res.queuedPivotDeliveriesCount} Sandbox pivot(s)`,
      tone: "emerald",
    });
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="Offer Ladder & Automatic Day-4 Downsell Sequencer"
        detail="Scans linked sequence non-clickers and queues Day-4 downsell pivot drips into Sandbox Preview Mode"
        rightSlot={<GitBranch className="w-4 h-4 text-[#10B981]" />}
      />

      <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Offer Ladder Name"
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
        />
        <select
          aria-label="Primary Offer"
          value={effPrimaryId}
          onChange={(e) => setPrimaryOfferId(e.target.value)}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
        >
          {offers.map((o) => (
            <option key={o.id} value={o.id}>
              Primary: {o.partnerName}
            </option>
          ))}
        </select>
        <select
          aria-label="Downsell Offer"
          value={effDownsellId}
          onChange={(e) => setDownsellOfferId(e.target.value)}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
        >
          {offers.map((o) => (
            <option key={o.id} value={o.id}>
              Downsell: {o.partnerName}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <select
            aria-label="Linked Sequence"
            value={effSeqId}
            onChange={(e) => setLinkedSequenceId(e.target.value)}
            className="flex-1 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            {sequences.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={30}
            value={noClickPivotDays}
            onChange={(e) => setNoClickPivotDays(Number(e.target.value) || 4)}
            title="No-click pivot days"
            className="w-14 h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
        </div>
        <button
          type="submit"
          disabled={createMut.isPending || offers.length === 0}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Offer Ladder</span>
        </button>
      </form>

      <div className="space-y-2">
        {ladders.map((lad) => (
          <div
            key={lad.id}
            className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold flex items-center gap-2">
                <span>{lad.name}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981]">
                  Day-{lad.noClickPivotDays} Pivot
                </span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Pivots Queued: {lad.pivotsTriggeredCount} · Real Recovered Revenue: ${lad.recoveredRevenueUsd.toFixed(2)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={evalMut.isPending}
                onClick={() => void handleEvaluate(lad.id)}
                className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 text-[#10B981] font-semibold inline-flex items-center gap-1 hover:bg-[#10B981]/10"
              >
                <Play className="w-3 h-3" />
                <span>Evaluate Day-{lad.noClickPivotDays} Pivot (Sandbox)</span>
              </button>
              <button
                type="button"
                onClick={() => void delMut.mutateAsync(lad.id)}
                className="h-7 w-7 text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {ladders.length === 0 && (
          <div className="text-[11px] text-slate-500 font-mono">
            No offer ladders configured yet. Add a primary → downsell ladder to recover non-clickers automatically.
          </div>
        )}
      </div>
    </section>
  );
}
