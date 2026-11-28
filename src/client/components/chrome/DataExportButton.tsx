import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import type { ExportableEntity } from "../../../shared/types";
import { downloadEntityExport } from "../../api/phase9aRevenue";
import { useUiStore } from "../../stores/uiStore";

export function DataExportButton({
  entity,
  label,
}: {
  entity: ExportableEntity;
  label?: string;
}) {
  const [busyFormat, setBusyFormat] = useState<"csv" | "json" | null>(null);
  const { pushToast } = useUiStore();

  async function handleExport(format: "csv" | "json") {
    setBusyFormat(format);
    try {
      const filename = await downloadEntityExport(entity, format);
      pushToast({
        title: `Exported ${label || entity} (${format.toUpperCase()})`,
        detail: filename,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Export failed",
        detail: err instanceof Error ? err.message : "Download failed",
        tone: "crimson",
      });
    } finally {
      setBusyFormat(null);
    }
  }

  return (
    <div
      className="inline-flex items-center rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] overflow-hidden text-[11px] font-mono"
      role="group"
      aria-label={`Export ${label || entity}`}
    >
      <button
        type="button"
        disabled={busyFormat !== null}
        onClick={() => void handleExport("csv")}
        className="h-7 px-2 hover:bg-white dark:hover:bg-[#151922] inline-flex items-center gap-1 border-r border-[#CDD5E0] dark:border-[#252C3B]"
        title={`Export ${entity} as formula-safe CSV`}
      >
        {busyFormat === "csv" ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Download className="w-3 h-3 text-[#10B981]" />
        )}
        <span>CSV</span>
      </button>
      <button
        type="button"
        disabled={busyFormat !== null}
        onClick={() => void handleExport("json")}
        className="h-7 px-2 hover:bg-white dark:hover:bg-[#151922] inline-flex items-center gap-1"
        title={`Export ${entity} as JSON`}
      >
        {busyFormat === "json" && <Loader2 className="w-3 h-3 animate-spin" />}
        <span>JSON</span>
      </button>
    </div>
  );
}
