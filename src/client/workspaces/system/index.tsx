import { useEffect, useState } from "react";
import { useUiStore } from "../../stores/uiStore";
import { useSystemStats } from "../../api/system";
import {
  useBackupsManifestQuery,
  useComputeRoutingQuery,
  useMcpToolsCatalogQuery,
} from "../../api/systemPhase8";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { AcademyAtlasSubView } from "./AcademyAtlasSubView";
import { BackupsRecoverySubView } from "./BackupsRecoverySubView";
import { ComputeControlSubView } from "./ComputeControlSubView";
import { GitOpsMcpSubView } from "./GitOpsMcpSubView";
import { LivingPitchDeckPanel } from "./LivingPitchDeckPanel";
import { RemoteOpsSubView } from "./RemoteOpsSubView";
import { SecurityAuditSubView } from "./SecurityAuditSubView";

type SystemSubViewId = "compute" | "remote" | "backups" | "security" | "gitops" | "academy" | "pitch";

export function SystemWorkspace() {
  const storeSubView = useUiStore((s) => s.activeSubView);
  const [subView, setSubView] = useState<SystemSubViewId>("compute");
  useEffect(() => {
    if (
      storeSubView === "compute" ||
      storeSubView === "remote" ||
      storeSubView === "backups" ||
      storeSubView === "security" ||
      storeSubView === "gitops" ||
      storeSubView === "academy" ||
      storeSubView === "pitch"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);
  const statsQuery = useSystemStats(true);
  const computeQuery = useComputeRoutingQuery(true);
  const backupsQuery = useBackupsManifestQuery(true);
  const mcpQuery = useMcpToolsCatalogQuery(true);

  const stats = statsQuery.data;
  const compute = computeQuery.data;
  const backupsCount = backupsQuery.data?.backups.length ?? 0;
  const mcpCount = mcpQuery.data?.count ?? 0;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="09 · System, Backups & Academy"
        title="Compute Router, Remote Ops, 3-2-1 Backups, Security, GitOps & V2 Academy"
        subtitle="Windows PC LM Studio & 5-tier budget router, SSRF-safe Discord/Telegram/WhatsApp bridge, VACUUM INTO snapshots + Markdown export, >=24-tool MCP & 61-feature Atlas."
        metaItems={[
          { label: stats?.sqliteWalMode ? "SQLITE WAL ONLINE" : "SQLITE", emphasis: "emerald" },
          { label: `${mcpCount} MCP TOOLS`, emphasis: "crimson" },
          { label: `${backupsCount} BACKUPS`, emphasis: "default" },
        ]}
      />

      <StudioKpiStrip
        items={[
          {
            id: "compute-tier",
            label: "Active Compute Tier",
            value: compute?.defaultTier || "cloud-budget",
            subtext: compute?.lmStudioReachable ? "Windows LM Studio Online ($0)" : `Spent $${(compute?.monthlySpendUsd ?? 0).toFixed(2)} / $${(compute?.monthlySpendCapUsd ?? 25).toFixed(0)}`,
            tone: "default",
          },
          {
            id: "backups-count",
            label: "Verified Backups & Exports",
            value: String(backupsCount),
            subtext: "Atomic VACUUM INTO + Markdown ZIP + Litestream R2",
            tone: "emerald",
          },
          {
            id: "vault-audit",
            label: "Secrets Vault & Audit Logs",
            value: `${stats?.counts.secretsStored ?? 0} / ${stats?.counts.auditLogs ?? 0}`,
            subtext: "AES-256-GCM encrypted secrets · immutable audit rows",
            tone: "default",
          },
          {
            id: "mcp-tools",
            label: "Unified MCP Tool Registry",
            value: `${mcpCount} Tools`,
            subtext: "Bearer-authenticated stdio MCP · ASK gates enforced",
            tone: "crimson",
          },
        ]}
      />

      <StudioSubNavBar<SystemSubViewId>
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "compute", label: "Compute & LM Studio" },
          { id: "remote", label: "Discord / Telegram / WhatsApp" },
          { id: "backups", label: "Backups & Markdown Export", count: backupsCount },
          { id: "security", label: "Security Vault & Audit Logs" },
          { id: "gitops", label: "GitOps, MCP & VPS Pack", count: mcpCount },
          { id: "academy", label: "20-Ch Academy & 61-Feature Atlas" },
          { id: "pitch", label: "Living Pitch Deck" },
        ]}
      />

      <div className="flex-1">
        {subView === "compute" && <ComputeControlSubView />}
        {subView === "remote" && <RemoteOpsSubView />}
        {subView === "backups" && <BackupsRecoverySubView />}
        {subView === "security" && <SecurityAuditSubView />}
        {subView === "gitops" && <GitOpsMcpSubView />}
        {subView === "academy" && <AcademyAtlasSubView />}
        {subView === "pitch" && (
          <div className="p-5">
            <LivingPitchDeckPanel />
          </div>
        )}
      </div>
    </div>
  );
}
