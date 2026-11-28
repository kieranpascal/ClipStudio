import { Download, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import {
  useExportPresetPackMutation,
  useImportPresetPackMutation,
} from "../../api/studioPhase9a";
import { useUiStore } from "../../stores/uiStore";

export function PresetPackPortabilityCard() {
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const fileRef = useRef<HTMLInputElement>(null);
  const exportMut = useExportPresetPackMutation();
  const importMut = useImportPresetPackMutation();
  const { pushToast } = useUiStore();

  async function handleExport() {
    const pack = await exportMut.mutateAsync();
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clipstudio-presets-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "Studio Preset Pack exported",
      detail: `${pack.slangDictionary.length} slang rules · ${pack.brandPresets.length} brand presets`,
      tone: "emerald",
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const res = await importMut.mutateAsync({ ...parsed, mode: importMode });
      pushToast({
        title: `Preset Pack imported (${importMode})`,
        detail: `${res.slangDictionary.length} slang rules · ${res.brandPresets.length} brand presets`,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Preset Pack import failed",
        detail: err instanceof Error ? err.message : "Invalid JSON preset pack",
        tone: "crimson",
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3 text-xs">
      <div>
        <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
          PORTABLE PRESET PACKS (SLANG DICTIONARY · BRAND PRESETS · COMPLIANCE DEFAULTS)
        </div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          Export or import versioned JSON studio preset packs with strict Zod v4 schema validation.
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={exportMut.isPending}
          onClick={() => void handleExport()}
          className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-semibold inline-flex items-center gap-1.5 hover:border-[#10B981]"
        >
          {exportMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-[#10B981]" />}
          <span>Export JSON Pack</span>
        </button>

        <select
          aria-label="Preset import mode"
          value={importMode}
          onChange={(e) => setImportMode(e.target.value as "merge" | "replace")}
          className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
        >
          <option value="merge">Merge with existing</option>
          <option value="replace">Replace existing</option>
        </select>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileSelect(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={importMut.isPending}
          onClick={() => fileRef.current?.click()}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5 hover:bg-[#c83024]"
        >
          {importMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>Import JSON Pack</span>
        </button>
      </div>
    </section>
  );
}
