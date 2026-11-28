import { Database, Download, FileText, HardDrive, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import {
  useBackupsManifestQuery,
  useCreateSnapshotMutation,
  useExportMarkdownMutation,
  useRestoreBackupMutation,
} from "../../api/systemPhase8";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function BackupsRecoverySubView() {
  const { pushToast } = useUiStore();
  const [notes, setNotes] = useState("Manual pre-publish SQLite snapshot");
  const backupsQuery = useBackupsManifestQuery(true);
  const snapMut = useCreateSnapshotMutation();
  const restoreMut = useRestoreBackupMutation();
  const exportMdMut = useExportMarkdownMutation();

  const backups = backupsQuery.data?.backups || [];

  async function handleSnapshot() {
    const res = await snapMut.mutateAsync(notes.trim() || undefined);
    pushToast({
      title: `Verified Snapshot Created (${res.integrityCheck})`,
      detail: `${res.manifest.id} · ${(res.manifest.sizeBytes / 1024).toFixed(1)} KB`,
      tone: "emerald",
    });
  }

  async function handleExportMarkdown() {
    const res = await exportMdMut.mutateAsync();
    pushToast({
      title: `Exported ${res.files.length} Markdown Knowledge Files`,
      detail: `ZIP ready (${res.manifest.id})`,
      tone: "emerald",
    });
  }

  async function handleRestore(backupId: string) {
    const res = await restoreMut.mutateAsync({ backupId, confirmRestore: true });
    pushToast({
      title: "SQLite Restored Cleanly",
      detail: `Safety backup ${res.safetySnapshotId || "created"} before restore`,
      tone: "emerald",
    });
  }

  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="action"
            title="Atomic SQLite Snapshots (VACUUM INTO) & Markdown Export"
            detail="7 daily / 4 weekly retention · Pre-restore safety snapshot auto-created"
          />

          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Snapshot note..."
              className="flex-1 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <button
              type="button"
              disabled={snapMut.isPending}
              onClick={() => void handleSnapshot()}
              className="h-9 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {snapMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              <span>Create Atomic Snapshot</span>
            </button>
            <button
              type="button"
              disabled={exportMdMut.isPending}
              onClick={() => void handleExportMarkdown()}
              className="h-9 px-3.5 rounded-xs bg-[#10B981] text-[#0B0E14] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {exportMdMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              <span>Export Markdown ZIP</span>
            </button>
          </div>
        </section>

        <section className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2 text-xs">
          <StudioSectionHeader
            zone="telemetry"
            title="Litestream -> Cloudflare R2"
            detail="Continuous 1s WAL offsite replication"
          />
          <p className="text-slate-600 dark:text-slate-300">
            Production config lives in <code className="font-mono">litestream.yml</code> &amp;{" "}
            <code className="font-mono">docker-compose.vps.yml</code>. Set{" "}
            <code className="font-mono">LITESTREAM_BUCKET</code>,{" "}
            <code className="font-mono">LITESTREAM_ENDPOINT</code>, and R2 keys for automatic VPS hydration on boot.
          </p>
          <div className="font-mono text-[11px] text-[#10B981] flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5" />
            <span>3-2-1 Backup Architecture Ready (Local WAL + VACUUM INTO + R2)</span>
          </div>
        </section>
      </div>

      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px] text-slate-500">
                <th className="py-2.5 px-3">ID &amp; Type</th>
                <th className="py-2.5 px-3">Notes / Path</th>
                <th className="py-2.5 px-3">SHA-256 &amp; Size</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2432]">
              {backups.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-3 font-mono">
                    <div className="font-semibold">{b.id}</div>
                    <div className="text-[10px] text-slate-500">{b.backupType}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div>{b.notes || "Backup artifact"}</div>
                    <div className="font-mono text-[10px] text-slate-500 truncate max-w-md">{b.filePath}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    <div>{(b.sizeBytes / 1024).toFixed(1)} KB</div>
                    <div className="text-[10px] text-slate-500">{b.sha256 ? b.sha256.slice(0, 16) : "—"}...</div>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                    <a
                      href={`/api/system/backups/${encodeURIComponent(b.id)}/download`}
                      className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1 text-[11px] hover:border-[#10B981]"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </a>
                    {b.backupType === "local_sqlite" && (
                      <button
                        type="button"
                        disabled={restoreMut.isPending}
                        onClick={() => void handleRestore(b.id)}
                        className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {backups.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No snapshots or Markdown exports recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
