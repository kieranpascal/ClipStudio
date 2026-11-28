import { AlertTriangle, CheckCircle2, Plus, Send, ShieldCheck, Trash2, Wifi } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, DistributionProviderType } from "../../../shared/types";
import {
  useCreateDistributionProviderMutation,
  useDeleteDistributionProviderMutation,
  useDispatchProviderMutation,
  useDistributionProvidersQuery,
  useTestDistributionProviderMutation,
} from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function ProviderBridgeCard({ clips }: { clips: ClipRecord[] }) {
  const pushToast = useUiStore((s) => s.pushToast);
  const query = useDistributionProvidersQuery(true);
  const createMut = useCreateDistributionProviderMutation();
  const deleteMut = useDeleteDistributionProviderMutation();
  const testMut = useTestDistributionProviderMutation();
  const dispatchMut = useDispatchProviderMutation();

  const [providerType, setProviderType] = useState<DistributionProviderType>("postiz");
  const [label, setLabel] = useState("Postiz 30+ Channel Bridge");
  const [baseUrl, setBaseUrl] = useState("https://api.postiz.com/public/v1");
  const [apiToken, setApiToken] = useState("");
  const [selectedClipId, setSelectedClipId] = useState(clips[0]?.id || "");
  const [formError, setFormError] = useState<string | null>(null);
  const [lastPreview, setLastPreview] = useState<string | null>(null);

  const providers = query.data?.providers || [];
  const catalog = query.data?.catalog || [];
  const advisories = query.data?.advisories || [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      const res = await createMut.mutateAsync({
        providerType,
        label: label.trim() || providerType,
        baseUrl: baseUrl.trim(),
        apiToken: apiToken.trim() || undefined,
      });
      setApiToken("");
      pushToast({
        title: `Provider connected: ${res.provider.label}`,
        detail: `${res.provider.connectedChannels.length} channel(s) · Vault encrypted`,
        tone: "emerald",
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save provider");
    }
  }

  function handleProviderTypeChange(next: DistributionProviderType) {
    setProviderType(next);
    const meta = catalog.find((c) => c.providerType === next);
    if (meta) {
      setLabel(meta.displayName.slice(0, 48));
      setBaseUrl(meta.defaultBaseUrl);
    }
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title="30+ Platform Multi-Provider Distribution Bridge"
        detail="Postiz, Upload-Post, Buffer, Post-Bridge, Ayrshare, Webhooks, Telegram, Discord, Bluesky (ATProto), Mastodon, WordPress & Beehiiv"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
        {advisories.slice(0, 3).map((adv) => (
          <div
            key={adv.platform}
            className="p-2.5 rounded-xs border border-[#F59E0B]/40 bg-[#F59E0B]/10 flex items-start gap-2"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono font-bold text-[#F59E0B]">{adv.platform} · 2026 QUOTA</div>
              <div className="text-slate-600 dark:text-slate-300">{adv.advisory}</div>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
        <select
          aria-label="Provider type"
          value={providerType}
          onChange={(e) => handleProviderTypeChange(e.target.value as DistributionProviderType)}
          className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        >
          {(catalog.length > 0
            ? catalog
            : [{ providerType: "postiz", displayName: "Postiz Open-Source Bridge (30+ Channels)" }]
          ).map((item) => (
            <option key={item.providerType} value={item.providerType}>
              {item.displayName}
            </option>
          ))}
        </select>

        <input
          aria-label="Provider label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Provider label..."
          className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        />

        <input
          aria-label="Provider HTTPS base URL"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://api.postiz.com/public/v1"
          className="md:col-span-3 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
        />

        <input
          aria-label="Provider API token (Vault)"
          type="password"
          value={apiToken}
          onChange={(e) => setApiToken(e.target.value)}
          placeholder="API token -> AES-256-GCM Vault"
          className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        />

        <button
          type="submit"
          disabled={createMut.isPending}
          className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Provider</span>
        </button>
      </form>

      {formError && (
        <div className="p-2.5 rounded-xs border border-[#E1392B]/50 bg-[#E1392B]/10 text-xs text-[#E1392B] font-mono">
          {formError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono text-[10px] text-slate-500 uppercase">Target Clip for Dispatch:</span>
        <select
          aria-label="Target clip for provider dispatch"
          value={selectedClipId}
          onChange={(e) => setSelectedClipId(e.target.value)}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        >
          <option value="">Active Drop</option>
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {providers.map((p) => (
          <div
            key={p.id}
            className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold">{p.label}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-[#10B981]/15 text-[#10B981]">
                  {p.providerType} · {p.connectedChannels.length} ch
                </span>
                {p.hasVaultToken && (
                  <span className="font-mono text-[10px] text-sky-400 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Vault {p.maskedTokenPreview}
                  </span>
                )}
                <span className="font-mono text-[10px] text-slate-500">status: {p.lastStatus}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500 truncate">{p.baseUrl}</div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  const res = await testMut.mutateAsync({ id: p.id, dryRun: true });
                  pushToast({ title: `Test ${p.label}: ${res.statusLabel}`, detail: res.message, tone: "emerald" });
                }}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
              >
                <Wifi className="w-3 h-3 text-[#10B981]" />
                <span>Test</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await dispatchMut.mutateAsync({
                    id: p.id,
                    clipId: selectedClipId || undefined,
                    dryRun: true,
                  });
                  setLastPreview(JSON.stringify(res.payloadPreview));
                  pushToast({
                    title: `Dry-Run Preview Ready (${res.targetChannels.length} ch)`,
                    detail: `${p.providerType} payload verified offline`,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-2.5 rounded-xs border border-[#10B981]/45 text-[#10B981] font-semibold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Dry-Run</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await dispatchMut.mutateAsync({
                    id: p.id,
                    clipId: selectedClipId || undefined,
                    dryRun: false,
                  });
                  pushToast({
                    title:
                      res.status === "awaiting_approval"
                        ? `ASK Gate Created (${res.approveToken || "Pending"})`
                        : "Live Dispatch Sent",
                    detail: `${res.targetChannels.length} channel(s) queued behind ASK approval`,
                    tone: res.status === "awaiting_approval" ? "amber" : "emerald",
                  });
                }}
                className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
              >
                <Send className="w-3 h-3" />
                <span>Live Dispatch (ASK)</span>
              </button>
              <button
                type="button"
                aria-label={`Delete provider ${p.label}`}
                onClick={() => void deleteMut.mutateAsync(p.id)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-400 hover:text-[#E1392B]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
        {providers.length === 0 && (
          <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
            No distribution providers configured yet. Add Postiz, Upload-Post, Buffer, Bluesky, Telegram, or Discord above.
          </div>
        )}
      </div>

      {lastPreview && (
        <div className="p-2.5 rounded-xs border border-[#10B981]/35 bg-[#10B981]/5 font-mono text-[10px] break-all">
          DRY-RUN PAYLOAD: {lastPreview}
        </div>
      )}
    </section>
  );
}
