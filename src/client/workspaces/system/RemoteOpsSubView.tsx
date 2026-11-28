import { Bell, Lock, Send, ShieldCheck, Terminal } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { RemoteProviderId } from "../../../shared/types";
import {
  useDispatchRemoteAlertMutation,
  useDispatchRemoteCommandMutation,
  useRemoteBridgeQuery,
  useSaveRemoteWebhookMutation,
  useUpdateRemoteBridgeMutation,
} from "../../api/systemPhase8";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { PocketCeoConsoleCard } from "./PocketCeoConsoleCard";
import { PocketCeoTokenResolverPanel } from "./PocketCeoTokenResolverPanel";

const QUICK_CMDS = ["/status", "/roi", "/top10", "/backup", "/mission Launch gaming Shorts", "/approve"];

export function RemoteOpsSubView() {
  const { pushToast } = useUiStore();
  const remoteQuery = useRemoteBridgeQuery(true);
  const saveHookMut = useSaveRemoteWebhookMutation();
  const updateCfgMut = useUpdateRemoteBridgeMutation();
  const cmdMut = useDispatchRemoteCommandMutation();
  const alertMut = useDispatchRemoteAlertMutation();

  const state = remoteQuery.data;
  const [provider, setProvider] = useState<RemoteProviderId>("discord");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [command, setCommand] = useState("/status");
  const [alertNote, setAlertNote] = useState("");

  async function handleSaveWebhook(e: FormEvent) {
    e.preventDefault();
    try {
      await saveHookMut.mutateAsync({ provider, webhookUrl });
      setWebhookUrl("");
      pushToast({ title: `${provider.toUpperCase()} Webhook Encrypted in Vault`, tone: "emerald" });
    } catch (err) {
      pushToast({
        title: "Webhook Rejected (SSRF Guard)",
        detail: err instanceof Error ? err.message : "Invalid URL",
        tone: "crimson",
      });
    }
  }

  async function handleRunCommand(cmdOverride?: string) {
    const c = (cmdOverride ?? command).trim();
    if (!c) return;
    const res = await cmdMut.mutateAsync({ platform: provider, command: c });
    pushToast({
      title: `Remote ${c} (${res.entry.status})`,
      detail: res.entry.summary,
      tone: res.entry.status === "failed" ? "crimson" : res.entry.status === "awaiting_approval" ? "amber" : "emerald",
    });
  }

  async function handleAlert(alertType: "mission-success" | "roi-surge") {
    const res = await alertMut.mutateAsync({
      provider,
      alertType,
      customNote: alertNote.trim() || undefined,
      dryRun: true,
    });
    pushToast({ title: res.note, detail: res.preview, tone: "emerald" });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Encrypted Webhook Bridge (SSRF Allowlisted)"
          detail="Allows ONLY discord.com, discordapp.com, api.telegram.org, graph.facebook.com"
        />

        <form onSubmit={(e) => void handleSaveWebhook(e)} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as RemoteProviderId)}
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono uppercase"
            >
              <option value="discord">Discord</option>
              <option value="telegram">Telegram</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
            <input
              type="url"
              required
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="sm:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              Stored AES-256-GCM · {state?.webhookPreviews[provider] || "Not configured"}
            </span>
            <button
              type="submit"
              disabled={saveHookMut.isPending}
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Lock className="w-3 h-3" />
              <span>Encrypt &amp; Save Webhook</span>
            </button>
          </div>
        </form>

        <div className="pt-3 border-t border-[#CDD5E0] dark:border-[#252C3B] space-y-2 text-xs">
          <div className="font-mono text-[11px] font-semibold text-slate-500">
            AI Director Alert Triggers
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117]">
              <input
                type="checkbox"
                checked={state?.alertOnMissionSuccess ?? true}
                onChange={(e) =>
                  void updateCfgMut.mutateAsync({ alertOnMissionSuccess: e.target.checked })
                }
                className="accent-[#E1392B]"
              />
              <span>Mission Success Alerts</span>
            </label>
            <label className="flex items-center gap-2 p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117]">
              <input
                type="checkbox"
                checked={state?.alertOnRevenueSurge ?? true}
                onChange={(e) =>
                  void updateCfgMut.mutateAsync({ alertOnRevenueSurge: e.target.checked })
                }
                className="accent-[#E1392B]"
              />
              <span>ROI Surge (+{state?.roiSurgeThresholdPct ?? 15}%)</span>
            </label>
          </div>
          <div className="flex gap-2">
            <input
              value={alertNote}
              onChange={(e) => setAlertNote(e.target.value)}
              placeholder="Custom alert test note..."
              className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <button
              type="button"
              onClick={() => void handleAlert("mission-success")}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
            >
              <Bell className="w-3 h-3 text-[#10B981]" />
              <span>Test Mission Alert</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAlert("roi-surge")}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
            >
              <span>Test ROI Surge</span>
            </button>
          </div>
        </div>
      </section>

      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Two-Way Slash Command Console"
          detail="Executes against SQLite while obeying ASK approval gates"
        />

        <div className="flex flex-wrap gap-1.5">
          {QUICK_CMDS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setCommand(q);
                void handleRunCommand(q);
              }}
              className="px-2 py-1 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px] hover:border-[#E1392B]"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="flex gap-2 text-xs">
          <div className="relative flex-1">
            <Terminal className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              className="w-full h-9 pl-8 pr-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </div>
          <button
            type="button"
            disabled={cmdMut.isPending}
            onClick={() => void handleRunCommand()}
            className="h-9 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Dispatch</span>
          </button>
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
          {(state?.commandHistory || []).map((entry) => (
            <div
              key={entry.id}
              className="p-2.5 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B]"
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#E1392B] font-semibold">
                  [{entry.platform.toUpperCase()}] {entry.command}
                </span>
                <span className="text-slate-500">{entry.status}</span>
              </div>
              <div className="mt-0.5 text-slate-600 dark:text-slate-300">{entry.summary}</div>
            </div>
          ))}
        </div>
      </section>

      <PocketCeoConsoleCard provider={provider} />
      <PocketCeoTokenResolverPanel provider={provider === "telegram" ? "telegram" : "discord"} />
    </div>
  );
}
