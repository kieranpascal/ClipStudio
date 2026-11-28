import { Copy, Key, LogOut, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  useCreateScopedTokenMutation,
  useLoginMutation,
  useLogoutMutation,
  useRegisterMutation,
} from "../../api/auth";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { useDialogA11y } from "../../hooks/useDialogA11y";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useUiStore();
  const { initialized, user, scope, setAuthSnapshot, clearAuth } = useAuthStore();
  const [mode, setMode] = useState<"login" | "register">(
    initialized ? "login" : "register"
  );
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [tokenScope, setTokenScope] = useState<"mcp" | "worker">("mcp");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const registerMut = useRegisterMutation();
  const loginMut = useLoginMutation();
  const logoutMut = useLogoutMutation();
  const tokenMut = useCreateScopedTokenMutation();

  useDialogA11y(authModalOpen, () => setAuthModalOpen(false), Boolean(user));

  useEffect(() => {
    if (!user) {
      setMode(initialized ? "login" : "register");
      setErrorMsg(null);
      setIssuedToken(null);
    }
  }, [initialized, user]);

  if (!authModalOpen) return null;

  const activeMode = !initialized ? "register" : mode;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (activeMode === "register") {
        const res = await registerMut.mutateAsync({ email, displayName, password });
        setAuthSnapshot({ initialized: true, user: res.user, scope: "browser" });
      } else {
        const res = await loginMut.mutateAsync({ email, password });
        setAuthSnapshot({ initialized: true, user: res.user, scope: "browser" });
      }
      setPassword("");
      setAuthModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const handleMintToken = async () => {
    setErrorMsg(null);
    try {
      const res = await tokenMut.mutateAsync({ scope: tokenScope, expiresInDays: 30 });
      setIssuedToken(res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create token");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => user && setAuthModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={user ? "Session and Scoped API Tokens" : "Authentication"}
        className="w-full max-w-md rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <h3 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              {user ? "Session & Scoped API Tokens" : activeMode === "register" ? "Initialize Owner Account" : "Sign In to ClipStudio V2"}
            </h3>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close authentication modal"
              className="p-1 text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-4 space-y-4">
          {user ? (
            <>
              <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-1 text-xs">
                <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                  {user.displayName} ({user.role})
                </div>
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {user.email} · Scope: {scope || "browser"}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Mint Scoped Bearer Token (MCP / Worker)</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={tokenScope}
                    onChange={(e) => setTokenScope(e.target.value as "mcp" | "worker")}
                    className="h-8 px-2 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                  >
                    <option value="mcp">mcp (External AI Agent)</option>
                    <option value="worker">worker (Windows GPU / CLI)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleMintToken}
                    disabled={tokenMut.isPending}
                    className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] disabled:opacity-50"
                  >
                    {tokenMut.isPending ? "Generating..." : "Generate 30d Token"}
                  </button>
                </div>

                {issuedToken && (
                  <div className="p-2.5 rounded-xs border border-emerald-500/40 bg-emerald-500/10 space-y-1">
                    <div className="text-[11px] font-mono text-[#10B981]">
                      Copy once — stored as SHA-256 hash in SQLite:
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[11px] font-mono break-all text-[#0B1120] dark:text-[#F8FAFC]">
                        {issuedToken}
                      </code>
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard?.writeText(issuedToken)}
                        className="p-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                        title="Copy token"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#CDD5E0] dark:border-[#252C3B] flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    await logoutMut.mutateAsync();
                    clearAuth(true);
                  }}
                  className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs font-semibold text-[#E1392B] inline-flex items-center gap-1.5 hover:bg-[#E1392B]/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {initialized && (
                <div className="grid grid-cols-2 p-0.5 rounded-xs bg-[#E6EAF0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setErrorMsg(null);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-[2px] ${
                      activeMode === "login"
                        ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC]"
                        : "text-slate-500"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-[2px] ${
                      activeMode === "register"
                        ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC]"
                        : "text-slate-500"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {activeMode === "register" && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Display Name
                  </span>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Kieran"
                    className="w-full h-9 px-2.5 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Email
                </span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@clipstudio.local"
                  className="w-full h-9 px-2.5 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Password (min 8 chars)
                </span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]"
                />
              </label>

              {errorMsg && (
                <div className="p-2 rounded-xs border border-[#E1392B]/40 bg-[#E1392B]/10 text-xs text-[#E1392B]">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={registerMut.isPending || loginMut.isPending}
                className="w-full h-9 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] disabled:opacity-50"
              >
                {activeMode === "register"
                  ? "Create Owner Session"
                  : "Sign In"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
