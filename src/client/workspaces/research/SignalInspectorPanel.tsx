import {
  BookmarkPlus,
  Check,
  Film,
  Loader2,
  Pin,
  Rocket,
  Sparkles,
  Tag,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type {
  CommanderStage,
  CounterClipResult,
  ResearchSignalRecord,
} from "../../../shared/types";
import {
  useBuyingIntentInbox,
  useCreateClipFromSignalMutation,
  usePatchSignalMutation,
  usePromoteSignalPlaybookMutation,
} from "../../api/research";
import { useUiStore } from "../../stores/uiStore";

interface SignalInspectorPanelProps {
  signal: ResearchSignalRecord | null;
  onClipCreated: (result: CounterClipResult) => void;
}

const STAGES: Array<{ id: CommanderStage; label: string }> = [
  { id: "inbox", label: "Inbox" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "in_production", label: "In Production" },
  { id: "archived", label: "Archived" },
];

export function SignalInspectorPanel({
  signal,
  onClipCreated,
}: SignalInspectorPanelProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const launchMissionFromContext = useUiStore((s) => s.launchMissionFromContext);
  const inboxQuery = useBuyingIntentInbox(Boolean(signal));
  const patchMutation = usePatchSignalMutation();
  const promoteMutation = usePromoteSignalPlaybookMutation();
  const createClipMutation = useCreateClipFromSignalMutation();

  const [notes, setNotes] = useState("");
  const [offerId, setOfferId] = useState<string>("");

  useEffect(() => {
    setNotes(signal?.notes || "");
    setOfferId(signal?.assignedOfferId || "");
  }, [signal?.id, signal?.notes, signal?.assignedOfferId]);

  if (!signal) {
    return (
      <aside className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-5 text-xs text-slate-500 dark:text-slate-400">
        Select any signal card, board item, or matrix point to inspect velocity telemetry, hook mechanic, monetization fit, and 1-click Studio / Playbook actions.
      </aside>
    );
  }

  const offers = inboxQuery.data?.offers || [];
  const chartData = signal.sparkline.map((pt, idx) => ({
    label: `T-${signal.sparkline.length - 1 - idx}`,
    velocity: pt.velocityScore,
  }));

  const handleSaveMeta = () => {
    patchMutation.mutate(
      {
        id: signal.id,
        notes,
        assignedOfferId: offerId || null,
      },
      {
        onSuccess: () =>
          pushToast({
            title: "Signal metadata saved",
            detail: offerId ? "Notes & target affiliate offer updated." : "Notes saved.",
            tone: "emerald",
          }),
      }
    );
  };

  const handleCreateClip = () => {
    createClipMutation.mutate(signal.id, {
      onSuccess: (res) => onClipCreated(res),
      onError: (err) =>
        pushToast({
          title: "Clip creation failed",
          detail: err instanceof Error ? err.message : "Could not create clip",
          tone: "crimson",
        }),
    });
  };

  const handlePromotePlaybook = () => {
    promoteMutation.mutate(
      { signalId: signal.id, domain: "hook" },
      {
        onSuccess: (res) =>
          pushToast({
            title: "Promoted to SelfMem Playbook",
            detail: `Rule ${res.rule.id} saved as hypothesis.`,
            tone: "emerald",
          }),
      }
    );
  };

  return (
    <aside className="sticky top-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-4">
      <div className="flex items-start justify-between gap-2 border-b border-[#DCE2EC] dark:border-[#252C3B] pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
            <span className="px-1.5 py-0.5 rounded-xs bg-[#E1392B]/15 text-[#E1392B] font-semibold">
              {signal.signalType.replace(/_/g, " ")}
            </span>
            {signal.niche && (
              <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 dark:bg-[#0E1117] text-slate-600 dark:text-slate-300">
                {signal.niche}
              </span>
            )}
            {signal.platform && (
              <span className="text-slate-500 dark:text-slate-400">{signal.platform}</span>
            )}
          </div>
          <h3 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] leading-snug">
            {signal.title}
          </h3>
          {signal.sourceName && (
            <div className="text-[11px] font-mono text-slate-500 truncate">
              Source: {signal.sourceName}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => patchMutation.mutate({ id: signal.id, pinned: !signal.pinned })}
          title={signal.pinned ? "Unpin priority" : "Pin priority"}
          className={`p-1.5 rounded-xs border ${
            signal.pinned
              ? "border-[#E1392B] bg-[#E1392B]/10 text-[#E1392B]"
              : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-400 hover:text-[#E1392B]"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
          <div className="text-[10px] font-mono text-slate-500">VELOCITY</div>
          <div className="font-mono text-sm font-bold tabular-nums text-[#10B981]">
            {signal.velocityScore}
          </div>
        </div>
        <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
          <div className="text-[10px] font-mono text-slate-500">GAP SCORE</div>
          <div className="font-mono text-sm font-bold tabular-nums text-[#F59E0B]">
            {signal.gapScore}
          </div>
        </div>
        <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
          <div className="text-[10px] font-mono text-slate-500">EST RPM</div>
          <div className="font-mono text-sm font-bold tabular-nums text-[#0B1120] dark:text-[#F8FAFC]">
            ${signal.estRpmUsd.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Historical Velocity Sparkline */}
      <div className="p-2.5 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
        <div className="text-[10px] font-mono text-slate-500 mb-1">
          PERSISTED VELOCITY SNAPSHOTS
        </div>
        <div className="h-20 w-full">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={chartData}>
              <XAxis dataKey="label" hide />
              <YAxis domain={[0, 100]} hide />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#151922",
                  border: "1px solid #252C3B",
                  fontSize: "11px",
                  color: "#F8FAFC",
                }}
              />
              <Line
                type="monotone"
                dataKey="velocity"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 2.5, fill: "#10B981" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Hook Mechanic & Monetization Fit */}
      <div className="space-y-2 text-xs">
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1">
          <div className="text-[10px] font-mono text-[#E1392B] font-semibold">
            HOOK MECHANIC
          </div>
          <p className="text-slate-700 dark:text-slate-200 leading-snug">
            {signal.hookMechanic}
          </p>
        </div>
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1">
          <div className="text-[10px] font-mono text-[#10B981] font-semibold">
            MONETIZATION FIT
          </div>
          <p className="text-slate-700 dark:text-slate-200 leading-snug">
            {signal.monetizationFit}
          </p>
        </div>
      </div>

      {/* Stage & Offer Assignment */}
      <div className="space-y-2 text-xs">
        <div className="font-mono text-[10px] text-slate-500">COMMANDER STAGE</div>
        <div className="grid grid-cols-2 gap-1.5">
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => patchMutation.mutate({ id: signal.id, status: st.id })}
              className={`h-7 px-2 rounded-xs border text-[11px] font-semibold transition-colors ${
                signal.stage === st.id
                  ? "border-[#E1392B] bg-[#E1392B]/15 text-[#E1392B]"
                  : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-600 dark:text-slate-300 hover:border-slate-400"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <label className="block pt-1">
          <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1 mb-1">
            <Tag className="w-3 h-3" /> TARGET AFFILIATE OFFER
          </span>
          <select
            value={offerId}
            onChange={(e) => setOfferId(e.target.value)}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          >
            <option value="">Auto-match by niche</option>
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.partnerName} ({offer.niche || "all"})
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-mono text-[10px] text-slate-500 mb-1 block">
            OPERATOR NOTES
          </span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Capture angle tweaks, creator sponsor details, or CTA notes..."
            className="w-full p-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          />
        </label>

        <button
          type="button"
          disabled={patchMutation.isPending}
          onClick={handleSaveMeta}
          className="w-full h-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#10B981] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Save Notes &amp; Offer</span>
        </button>
      </div>

      {/* Primary Actions */}
      <div className="pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] space-y-2">
        <button
          type="button"
          disabled={createClipMutation.isPending}
          onClick={handleCreateClip}
          className="w-full h-9 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          {createClipMutation.isPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Film className="w-3.5 h-3.5" />
          )}
          <span>Create Clip &amp; Open Studio</span>
        </button>

        <button
          type="button"
          disabled={promoteMutation.isPending}
          onClick={handlePromotePlaybook}
          className="w-full h-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#10B981] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Promote to Playbook</span>
          <Sparkles className="w-3 h-3 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() =>
            launchMissionFromContext({
              prompt: `Build a high-retention short around "${signal.title}" using hook mechanic: ${signal.hookMechanic}`,
              nicheFocus: signal.niche || "tech-ai",
              sourceLabel: `Commander Signal: ${signal.title.slice(0, 48)}`,
              targetOfferId: offerId || undefined,
            })
          }
          className="w-full h-8 rounded-xs border border-[#E1392B]/50 bg-[#E1392B]/10 text-[#E1392B] hover:bg-[#E1392B]/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Launch 12-Stage Mission From Here</span>
        </button>
      </div>
    </aside>
  );
}
