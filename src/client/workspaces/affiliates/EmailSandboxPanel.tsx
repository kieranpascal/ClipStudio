import { Inbox, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EmailDeliveryRecord, EmailSettingsConfig } from "../../../shared/types";
import { useUpdateEmailSettingsMutation } from "../../api/funnels";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function EmailSandboxPanel({
  settings,
  deliveries,
  selectedDeliveryId,
  onSelectDelivery,
}: {
  settings: EmailSettingsConfig;
  deliveries: EmailDeliveryRecord[];
  selectedDeliveryId: string;
  onSelectDelivery: (id: string) => void;
}) {
  const { pushToast } = useUiStore();
  const settingsMut = useUpdateEmailSettingsMutation();
  const [showSettings, setShowSettings] = useState(false);
  const [draftSettings, setDraftSettings] = useState<EmailSettingsConfig>(settings);

  const activeDelivery =
    deliveries.find((d) => d.id === selectedDeliveryId) || deliveries[0] || null;

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await settingsMut.mutateAsync(draftSettings);
      setShowSettings(false);
      pushToast({
        title: "Email transport updated",
        detail: draftSettings.liveEmailSendingEnabled
          ? `Live via ${draftSettings.provider}`
          : "Sandbox Preview Mode ON",
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Missing vault credentials",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <>
      <div
        className={`px-4 py-3 rounded-xs border flex flex-wrap items-center justify-between gap-3 text-xs ${
          settings.liveEmailSendingEnabled
            ? "border-[#E1392B]/50 bg-[#E1392B]/10"
            : "border-[#10B981]/40 bg-[#10B981]/10"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <ShieldAlert
            className={`w-4 h-4 ${
              settings.liveEmailSendingEnabled ? "text-[#E1392B]" : "text-[#10B981]"
            }`}
          />
          <div>
            <span className="font-mono font-bold uppercase">
              {settings.liveEmailSendingEnabled
                ? `LIVE SENDING ENABLED (${settings.provider.toUpperCase()})`
                : "SANDBOX MODE (SAFE PREVIEW)"}
            </span>
            <span className="text-slate-400 ml-2">
              {settings.liveEmailSendingEnabled
                ? "Emails dispatch via Secrets Vault transport with RFC List-Unsubscribe."
                : "Zero external emails are sent. All drips render into the Sandbox Email Inbox."}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftSettings(settings);
            setShowSettings((v) => !v);
          }}
          className="h-7 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold"
        >
          {showSettings ? "Close Transport" : "Configure Transport"}
        </button>
      </div>

      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
        >
          <select
            value={draftSettings.provider}
            onChange={(e) =>
              setDraftSettings((s) => ({
                ...s,
                provider: e.target.value as EmailSettingsConfig["provider"],
              }))
            }
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="sandbox">Sandbox Preview (No Send)</option>
            <option value="resend">Resend API (RESEND_API_KEY)</option>
            <option value="brevo">Brevo API (BREVO_API_KEY)</option>
            <option value="smtp">SMTP (SMTP_PASS in Vault)</option>
          </select>
          <input
            value={draftSettings.fromName}
            onChange={(e) => setDraftSettings((s) => ({ ...s, fromName: e.target.value }))}
            placeholder="From Name"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <input
            type="email"
            value={draftSettings.fromEmail}
            onChange={(e) => setDraftSettings((s) => ({ ...s, fromEmail: e.target.value }))}
            placeholder="From Email"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={draftSettings.liveEmailSendingEnabled}
              onChange={(e) =>
                setDraftSettings((s) => ({ ...s, liveEmailSendingEnabled: e.target.checked }))
              }
            />
            <span>Enable Live Sending</span>
          </label>
          {draftSettings.provider === "smtp" && (
            <>
              <input
                value={draftSettings.smtpHost}
                onChange={(e) => setDraftSettings((s) => ({ ...s, smtpHost: e.target.value }))}
                placeholder="smtp.fastmail.com"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
              <input
                type="number"
                value={draftSettings.smtpPort}
                onChange={(e) =>
                  setDraftSettings((s) => ({ ...s, smtpPort: Number(e.target.value) || 587 }))
                }
                placeholder="587"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
              <input
                value={draftSettings.smtpUser}
                onChange={(e) => setDraftSettings((s) => ({ ...s, smtpUser: e.target.value }))}
                placeholder="SMTP Username"
                className="h-8 px-2.5 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </>
          )}
          <button
            type="submit"
            className="h-8 px-4 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold"
          >
            Save Transport Settings
          </button>
        </form>
      )}

      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Sandbox Email Inbox & Rendered Preview"
          detail={`${deliveries.length} rendered deliveries`}
          rightSlot={<Inbox className="w-4 h-4 text-[#10B981]" />}
        />
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {deliveries.map((dlv) => (
            <div
              key={dlv.id}
              onClick={() => onSelectDelivery(dlv.id)}
              className={`px-3 py-2 rounded-xs border cursor-pointer flex items-center justify-between gap-2 text-xs ${
                activeDelivery?.id === dlv.id
                  ? "border-[#10B981] bg-[#10B981]/10"
                  : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{dlv.subject || "(Untitled)"}</div>
                <div className="font-mono text-[10px] text-slate-500">
                  To: {dlv.recipientEmail || dlv.subscriberId} · Var {dlv.variantKey}
                </div>
              </div>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981]">
                {dlv.status}
              </span>
            </div>
          ))}
        </div>
        {activeDelivery?.renderedHtml ? (
          <iframe
            title="Sandbox Email HTML Preview"
            sandbox=""
            srcDoc={activeDelivery.renderedHtml}
            className="w-full h-72 rounded-xs border border-[#252C3B] bg-[#0B0E14]"
          />
        ) : (
          <div className="py-10 text-center text-xs text-slate-500">
            Click Render on any step or submit an opt-in on /lp/:slug to inspect rendered HTML here.
          </div>
        )}
      </section>
    </>
  );
}
