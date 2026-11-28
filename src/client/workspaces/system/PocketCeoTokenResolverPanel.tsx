import { CheckCircle2, KeyRound, Send, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  useDispatchOpsDigestMutation,
  usePocketCeoTokensQuery,
  useResolvePocketCeoTokenMutation,
} from "../../api/fleetMarginOps";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function PocketCeoTokenResolverPanel({
  provider,
}: {
  provider: "discord" | "telegram";
}) {
  const { pushToast } = useUiStore();
  const tokensQuery = usePocketCeoTokensQuery();
  const resolveMut = useResolvePocketCeoTokenMutation();
  const digestMut = useDispatchOpsDigestMutation();

  const [manualToken, setManualToken] = useState("");
  const [digestPreview, setDigestPreview] = useState<string | null>(null);

  const tokens = tokensQuery.data?.tokens || [];
  const pendingCount = tokens.filter((t) => t.status === "pending").length;

  async function handleResolve(tokenCode: string, decision: "approve" | "reject") {
    try {
      const res = await resolveMut.mutateAsync({ tokenCode, decision });
      setManualToken("");
      pushToast({
        title: `Token ${tokenCode} ${decision === "approve" ? "Approved" : "Rejected"}`,
        detail: res.summary,
        tone: decision === "approve" ? "emerald" : "amber",
      });
    } catch (err) {
      pushToast({
        title: `Token ${tokenCode} Failed`,
        detail: err instanceof Error ? err.message : "Resolution error",
        tone: "crimson",
      });
    }
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualToken.trim()) return;
    void handleResolve(manualToken.trim().toUpperCase(), "approve");
  }

  async function handleDispatchDigest(dryRun: boolean) {
    try {
      const res = await digestMut.mutateAsync({ provider, dryRun });
      setDigestPreview(res.preview);
      pushToast({
        title: `Ops Digest (${res.status})`,
        detail: res.note,
        tone: res.status === "awaiting_approval" ? "amber" : res.status === "failed" ? "crimson" : "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Ops Digest Failed",
        detail: err instanceof Error ? err.message : "Dispatch error",
        tone: "crimson",
      });
    }
  }

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="Pocket CEO 1-Tap Token Resolver & Ops Sentinel Digest Dispatch"
        detail="Persistent APR-... tokens (24h TTL, single-use replay protection) linked directly to approval_gates"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-[2px] bg-[#F59E0B]/15 text-[#F59E0B] font-bold">
              {pendingCount} PENDING TOKEN{pendingCount === 1 ? "" : "S"}
            </span>
            <button
              type="button"
              disabled={digestMut.isPending}
              onClick={() => void handleDispatchDigest(true)}
              className="h-7 px-2.5 rounded-xs border border-[#10B981]/60 text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>Dispatch Ops Digest (Dry-Run)</span>
            </button>
          </div>
        }
      />

      <form onSubmit={handleManualSubmit} className="flex flex-wrap items-center gap-2 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            aria-label="Manual APR token code"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Enter APR-XXXXXX token to approve..."
            className="w-full h-8 pl-8 pr-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono uppercase"
          />
        </div>
        <button
          type="submit"
          disabled={!manualToken.trim() || resolveMut.isPending}
          className="h-8 px-3 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold"
        >
          Resolve APR Token
        </button>
      </form>

      {digestPreview && (
        <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/5 font-mono text-[11px] text-slate-700 dark:text-slate-200">
          {digestPreview}
        </div>
      )}

      <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
        {tokens.map((tok) => (
          <div
            key={tok.id}
            className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="font-mono text-[11px] flex items-center gap-2">
                <span className="font-bold text-[#F59E0B]">{tok.tokenCode}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-[2px] text-[10px] uppercase font-bold ${
                    tok.status === "approved"
                      ? "bg-[#10B981]/15 text-[#10B981]"
                      : tok.status === "pending"
                        ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                        : "bg-[#E1392B]/15 text-[#E1392B]"
                  }`}
                >
                  {tok.status}
                </span>
                <span className="text-slate-500">gate: {tok.approvalGateId}</span>
              </div>
              <div className="text-slate-600 dark:text-slate-300 truncate">
                {tok.previewSummary || tok.commandText}
              </div>
            </div>

            {tok.status === "pending" && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={resolveMut.isPending}
                  onClick={() => void handleResolve(tok.tokenCode, "approve")}
                  className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={resolveMut.isPending}
                  onClick={() => void handleResolve(tok.tokenCode, "reject")}
                  className="h-7 px-2.5 rounded-xs border border-[#E1392B] text-[#E1392B] font-semibold inline-flex items-center gap-1"
                >
                  <XCircle className="w-3 h-3" />
                  <span>Reject</span>
                </button>
              </div>
            )}
          </div>
        ))}
        {tokens.length === 0 && (
          <div className="text-[11px] font-mono text-slate-500">
            No Pocket CEO APR-... approval tokens issued yet. Trigger a gated command above to issue one.
          </div>
        )}
      </div>
    </section>
  );
}
