import { KeyRound, Lock, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  useDeleteVaultSecretMutation,
  useUpsertVaultSecretMutation,
  useVaultSecrets,
} from "../../api/auth";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { useDialogA11y } from "../../hooks/useDialogA11y";

const PRESET_KEY_NAMES = [
  "GEMINI_API_KEY",
  "RESEND_API_KEY",
  "SMTP_PASS",
  "DISCORD_WEBHOOK_URL",
  "R2_SECRET_KEY",
  "TWITCH_CLIENT_SECRET",
];

export function SecretsVaultModal() {
  const { vaultModalOpen, setVaultModalOpen } = useUiStore();
  const { user } = useAuthStore();
  const vaultQuery = useVaultSecrets(vaultModalOpen && Boolean(user));
  const upsertMut = useUpsertVaultSecretMutation();
  const deleteMut = useDeleteVaultSecretMutation();

  const [keyName, setKeyName] = useState("GEMINI_API_KEY");
  const [value, setValue] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useDialogA11y(vaultModalOpen, () => setVaultModalOpen(false));

  if (!vaultModalOpen) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await upsertMut.mutateAsync({
        keyName: keyName.trim().toUpperCase(),
        value,
      });
      setValue("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save secret");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => setVaultModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Encrypted Secrets Vault"
        className="w-full max-w-lg rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F59E0B]" />
            <h3 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              Encrypted Secrets Vault (AES-256-GCM)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setVaultModalOpen(false)}
            aria-label="Close Secrets Vault modal"
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {!user ? (
            <div className="p-3 rounded-xs border border-amber-500/40 bg-amber-500/10 text-xs text-amber-600 dark:text-amber-400">
              Sign in first to manage encrypted credentials in SQLite.
            </div>
          ) : (
            <>
              <form onSubmit={handleSave} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Key Name (UPPER_SNAKE_CASE)
                    </span>
                    <input
                      required
                      list="vault-preset-keys"
                      value={keyName}
                      onChange={(e) => setKeyName(e.target.value)}
                      className="w-full h-9 px-2.5 font-mono text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                    />
                    <datalist id="vault-preset-keys">
                      {PRESET_KEY_NAMES.map((k) => (
                        <option key={k} value={k} />
                      ))}
                    </datalist>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Secret Value (Write-Only)
                    </span>
                    <input
                      required
                      type="password"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder="Paste API key or token..."
                      className="w-full h-9 px-2.5 font-mono text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                    />
                  </label>
                </div>

                {errorMsg && (
                  <div className="p-2 rounded-xs border border-[#E1392B]/40 bg-[#E1392B]/10 text-xs text-[#E1392B]">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={upsertMut.isPending}
                  className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{upsertMut.isPending ? "Encrypting..." : "Encrypt & Store"}</span>
                </button>
              </form>

              <div className="border-t border-[#CDD5E0] dark:border-[#252C3B] pt-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-2">
                  Stored Secrets (Masked Previews Only)
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {(vaultQuery.data?.secrets || []).map((secret) => (
                    <div
                      key={secret.keyName}
                      className="px-3 py-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                          {secret.keyName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {secret.maskedPreview} · updated {secret.updatedAt.slice(0, 19).replace("T", " ")}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteMut.mutate(secret.keyName)}
                        aria-label={`Delete ${secret.keyName}`}
                        className="p-1.5 text-slate-400 hover:text-[#E1392B]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {!vaultQuery.isLoading && (vaultQuery.data?.secrets || []).length === 0 && (
                    <div className="text-xs text-slate-500 py-3 text-center">
                      No credentials stored in SQLite vault yet.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
