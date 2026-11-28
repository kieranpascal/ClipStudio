import { CheckCircle2, MessageSquareCode, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { PocketCeoResponse, RemoteProviderId } from "../../../shared/types";
import {
  useOpsSentinelDigestQuery,
  usePocketCeoCommandMutation,
} from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const CEO_PRESETS = [
  "check watchdog and show top EV play",
  "run channel sentinel and morning briefing",
  "publish live clip via wave cascade",
];

export function PocketCeoConsoleCard({ provider }: { provider: RemoteProviderId }) {
  const { pushToast } = useUiStore();
  const digestQuery = useOpsSentinelDigestQuery();
  const ceoMut = usePocketCeoCommandMutation();

  const [instruction, setInstruction] = useState(CEO_PRESETS[0]);
  const [lastResult, setLastResult] = useState<PocketCeoResponse | null>(null);

  const digest = digestQuery.data?.digest;

  async function runInstruction(text: string, approveToken?: string) {
    const res = await ceoMut.mutateAsync({
      instruction: text,
      platform: provider,
      approveToken,
    });
    setLastResult(res);
    pushToast({
      title: `Pocket CEO (${res.status})`,
      detail: res.summary.slice(0, 110),
      tone: res.status === "awaiting_approval" ? "amber" : res.status === "failed" ? "crimson" : "emerald",
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!instruction.trim()) return;
    void runInstruction(instruction.trim());
  }

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="Conversational 'Pocket CEO' Remote Ops & Daily Sentinel Digest"
        detail="Natural-language instructions routed via Unified Tool Registry with 1-tap ASK approve tokens"
        rightSlot={<MessageSquareCode className="w-4 h-4 text-[#10B981]" />}
      />

      {digest && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 font-mono tabular-nums text-xs">
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">PENDING ASK GATES</div>
            <div className="font-bold text-[#F59E0B]">{digest.pendingApprovalGatesCount}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">WATCHDOG ALERTS</div>
            <div className="font-bold text-[#E1392B]">{digest.watchdogAlertsCount}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">THROTTLED CHANNELS</div>
            <div className="font-bold">{digest.sentinelThrottledCount}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">7D LIVE REVENUE</div>
            <div className="font-bold text-[#10B981]">${digest.live7dRevenueUsd.toFixed(2)}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">TOP EV PLAY</div>
            <div className="font-bold truncate">
              {digest.topEvPlay ? `$${digest.topEvPlay.evUsd.toFixed(0)} · ${digest.topEvPlay.offerName}` : "None"}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {CEO_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setInstruction(p);
              void runInstruction(p);
            }}
            className="px-2.5 py-1 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px] hover:border-[#10B981]"
          >
            {p}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 text-xs">
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Ask Pocket CEO (e.g., check watchdog, evaluate wave cascades, and show top EV play)"
          className="flex-1 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        />
        <button
          type="submit"
          disabled={ceoMut.isPending}
          className="h-9 px-4 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold"
        >
          Run Pocket CEO
        </button>
      </form>

      {lastResult && (
        <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2 text-xs">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="font-bold uppercase text-[#10B981]">Status: {lastResult.status}</span>
            <span className="text-slate-500">Pending ASK gates: {lastResult.pendingApprovalsCount}</span>
          </div>
          {lastResult.actions.map((act, idx) => (
            <div
              key={`${act.toolName}_${idx}`}
              className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-semibold">
                  {act.toolName} ({act.gatePolicy} · {act.status})
                </div>
                <div className="text-slate-400">{act.summary}</div>
              </div>
              {act.approveToken && (
                <button
                  type="button"
                  onClick={() => void runInstruction(`approve ${act.approveToken}`, act.approveToken)}
                  className="h-7 px-2.5 rounded-xs bg-[#F59E0B] text-[#0B0E14] font-mono font-bold text-[11px] inline-flex items-center gap-1"
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>1-Tap Approve ({act.approveToken})</span>
                </button>
              )}
              {act.status === "executed" && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
