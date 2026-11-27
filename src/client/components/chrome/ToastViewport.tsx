import { CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { useUiStore } from "../../stores/uiStore";

export function ToastViewport() {
  const { toasts, dismissToast } = useUiStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const borderTone =
          toast.tone === "emerald"
            ? "border-[#10B981]/60"
            : toast.tone === "crimson"
              ? "border-[#E1392B]/70"
              : toast.tone === "amber"
                ? "border-[#F59E0B]/70"
                : "border-[#CDD5E0] dark:border-[#252C3B]";
        const Icon =
          toast.tone === "emerald"
            ? CheckCircle2
            : toast.tone === "crimson" || toast.tone === "amber"
              ? AlertTriangle
              : Info;
        const iconColor =
          toast.tone === "emerald"
            ? "text-[#10B981]"
            : toast.tone === "crimson"
              ? "text-[#E1392B]"
              : toast.tone === "amber"
                ? "text-[#F59E0B]"
                : "text-sky-500";

        return (
          <div
            key={toast.id}
            data-testid="studio-toast"
            className={`pointer-events-auto rounded-xs border ${borderTone} bg-white dark:bg-[#151922] shadow-lg px-3.5 py-2.5 flex items-start gap-2.5`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                {toast.title}
              </div>
              {toast.detail && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug break-words">
                  {toast.detail}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-0.5 text-slate-400 hover:text-[#0B1120] dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
