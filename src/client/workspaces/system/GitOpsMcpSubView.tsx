import { Check, Copy, GitBranch, GitCommit, Server } from "lucide-react";
import { useState } from "react";
import { useGitOpsStatusQuery, useMcpToolsCatalogQuery } from "../../api/systemPhase8";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function GitOpsMcpSubView() {
  const gitQuery = useGitOpsStatusQuery(true);
  const mcpQuery = useMcpToolsCatalogQuery(true);
  const [selectedPackIdx, setSelectedPackIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const git = gitQuery.data;
  const tools = mcpQuery.data?.tools || [];
  const pack = git?.graduationPack || [];
  const activePack = pack[selectedPackIdx];

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "clipstudio-v2": {
          command: "node",
          args: ["scripts/mcp-server.mjs"],
          env: {
            CLIPSTUDIO_API_BASE: "http://127.0.0.1:3000",
            CLIPSTUDIO_MCP_TOKEN: "<MINT_IN_SECURITY_VAULT>",
          },
        },
      },
    },
    null,
    2
  );

  function copyContent(text: string) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title={`GitOps Status (${git?.branch || "v2-rebuild"})`}
            detail={git?.clean ? "Working tree clean" : `${git?.statusLines.length ?? 0} changed path(s)`}
          />

          <div className="p-3 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[11px] max-h-36 overflow-y-auto space-y-0.5">
            {(git?.statusLines || []).length === 0 ? (
              <div className="text-[#10B981]">Working tree clean (safe execFile git inspection)</div>
            ) : (
              git?.statusLines.map((line, i) => <div key={i}>{line}</div>)
            )}
          </div>

          <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
            {(git?.recentCommits || []).map((c) => (
              <div
                key={c.hash}
                className="px-2.5 py-1.5 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between gap-2"
              >
                <span className="truncate flex items-center gap-1.5">
                  <GitCommit className="w-3 h-3 text-[#E1392B] shrink-0" />
                  <span className="font-mono text-[#E1392B]">{c.hash}</span>
                  <span className="truncate">{c.subject}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">{c.date}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title={`Unified MCP Server (${tools.length} Tools)`}
            detail="scripts/mcp-server.mjs · Bearer Token + ASK Gates"
            rightSlot={
              <button
                type="button"
                onClick={() => copyContent(mcpSnippet)}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                <span>Copy MCP Config</span>
              </button>
            }
          />

          <pre className="p-2.5 rounded-xs bg-[#0E1117] text-slate-200 font-mono text-[11px] overflow-x-auto">
            {mcpSnippet}
          </pre>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto text-[11px]">
            {tools.map((t) => (
              <div
                key={t.name}
                className="px-2.5 py-1.5 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2"
              >
                <span className="font-mono truncate">{t.name}</span>
                <span
                  className={`font-mono text-[10px] px-1 rounded-xs shrink-0 ${
                    t.gatePolicy === "ASK"
                      ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                      : "bg-[#10B981]/15 text-[#10B981]"
                  }`}
                >
                  {t.gatePolicy}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="VPS & Litestream R2 Graduation Pack"
          detail="Local Windows GPU -> 24/7 Ubuntu VPS + Cloudflare R2 continuous sync"
          rightSlot={
            activePack && (
              <button
                type="button"
                onClick={() => copyContent(activePack.content)}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy {activePack.path}</span>
              </button>
            )
          }
        />

        <div className="flex flex-wrap gap-1.5">
          {pack.map((f, idx) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedPackIdx(idx)}
              className={`h-8 px-3 rounded-xs font-mono text-xs inline-flex items-center gap-1.5 border ${
                selectedPackIdx === idx
                  ? "border-[#E1392B] bg-[#E1392B]/10 text-[#E1392B]"
                  : "border-[#CDD5E0] dark:border-[#252C3B]"
              }`}
            >
              {f.path.includes("docker") || f.path.includes("litestream") ? (
                <Server className="w-3 h-3" />
              ) : (
                <GitBranch className="w-3 h-3" />
              )}
              <span>{f.path}</span>
            </button>
          ))}
        </div>

        {activePack && (
          <pre className="p-3 rounded-xs bg-[#0E1117] text-slate-200 font-mono text-[11px] max-h-64 overflow-auto">
            {activePack.content || "File not found"}
          </pre>
        )}
      </section>
    </div>
  );
}
