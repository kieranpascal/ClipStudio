import { KeyRound, Lock, Search, ShieldCheck, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  useCreateScopedTokenMutation,
  useDeleteVaultSecretMutation,
  useUpsertVaultSecretMutation,
  useVaultSecrets,
} from "../../api/auth";
import { useSystemAudit } from "../../api/system";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function SecurityAuditSubView() {
  const { pushToast } = useUiStore();
  const vaultQuery = useVaultSecrets(true);
  const auditQuery = useSystemAudit(true);
  const upsertMut = useUpsertVaultSecretMutation();
  const deleteMut = useDeleteVaultSecretMutation();
  const tokenMut = useCreateScopedTokenMutation();

  const [keyName, setKeyName] = useState("GEMINI_API_KEY");
  const [secretVal, setSecretVal] = useState("");
  const [tokenScope, setTokenScope] = useState<"mcp" | "worker">("mcp");
  const [mintedToken, setMintedToken] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState("");

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    const logs = auditQuery.data?.logs || [];
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.status.toLowerCase().includes(q) ||
        (l.entityId || "").toLowerCase().includes(q)
    );
  }, [auditQuery.data?.logs, auditSearch]);

  async function handleSaveSecret(e: FormEvent) {
    e.preventDefault();
    if (!keyName.trim() || !secretVal.trim()) return;
    await upsertMut.mutateAsync({ keyName: keyName.trim().toUpperCase(), value: secretVal });
    setSecretVal("");
    pushToast({ title: `Encrypted ${keyName.toUpperCase()} in Vault`, tone: "emerald" });
  }

  async function handleMintToken() {
    const res = await tokenMut.mutateAsync({ scope: tokenScope, expiresInDays: 30 });
    setMintedToken(res.token);
    pushToast({ title: `Minted 30-day ${res.scope} Bearer Token`, tone: "emerald" });
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="AES-256-GCM Secrets Vault & Scoped Tokens"
          detail="Masked reads only; tokens stored as SHA-256 hashes"
        />

        <form onSubmit={(e) => void handleSaveSecret(e)} className="space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="GEMINI_API_KEY"
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
            <input
              type="password"
              value={secretVal}
              onChange={(e) => setSecretVal(e.target.value)}
              placeholder="Secret value..."
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </div>
          <button
            type="submit"
            className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Lock className="w-3 h-3" />
            <span>Encrypt &amp; Store Secret</span>
          </button>
        </form>

        <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
          {(vaultQuery.data?.secrets || []).map((s) => (
            <div
              key={s.keyName}
              className="px-2.5 py-1.5 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between"
            >
              <div>
                <div className="font-mono font-semibold">{s.keyName}</div>
                <div className="font-mono text-[10px] text-slate-500">{s.maskedPreview}</div>
              </div>
              <button
                type="button"
                onClick={() => void deleteMut.mutateAsync(s.keyName)}
                className="p-1 text-slate-400 hover:text-[#E1392B]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#CDD5E0] dark:border-[#252C3B] space-y-2 text-xs">
          <div className="font-mono text-[11px] font-semibold flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Mint Scoped Bearer Token (MCP / Worker)</span>
          </div>
          <div className="flex gap-2">
            <select
              value={tokenScope}
              onChange={(e) => setTokenScope(e.target.value as "mcp" | "worker")}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            >
              <option value="mcp">mcp (CLIPSTUDIO_MCP_TOKEN)</option>
              <option value="worker">worker (CLIPSTUDIO_WORKER_TOKEN)</option>
            </select>
            <button
              type="button"
              onClick={() => void handleMintToken()}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#0B0E14] font-semibold"
            >
              Mint Token
            </button>
          </div>
          {mintedToken && (
            <div className="p-2 rounded-xs bg-[#0E1117] border border-[#10B981]/40 font-mono text-[10px] text-[#10B981] break-all">
              {mintedToken}
            </div>
          )}
        </div>
      </section>

      <section className="xl:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title={`Immutable Audit Log Explorer (${filteredLogs.length})`}
          detail="Every ASK gate, secret write, publish & backup event"
          rightSlot={
            <div className="flex items-center gap-2">
              <DataExportButton entity="audit_logs" label="Audit Logs" />
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter audit logs..."
                  className="h-8 pl-8 pr-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
                />
              </div>
            </div>
          }
        />

        <div className="space-y-1.5 max-h-[430px] overflow-y-auto text-xs">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="px-3 py-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-mono font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-3 h-3 text-[#10B981] shrink-0" />
                  <span className="truncate">{log.action}</span>
                  <span className="text-[10px] text-slate-500">by {log.actor}</span>
                </div>
                <div className="font-mono text-[10px] text-slate-500 truncate">
                  {log.entityType || "system"}:{log.entityId || "global"} · {log.createdAt.slice(0, 19).replace("T", " ")}
                </div>
              </div>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-slate-200 dark:bg-[#151922] shrink-0">
                {log.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
