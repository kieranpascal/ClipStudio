import { ArrowDown, ArrowUp, Ban, Eye, GitBranch, GitMerge, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import type { PlaybookDomain, PlaybookRuleRecord, PlaybookRuleStatus } from "../../../shared/types";
import { useCreatePlaybookRuleMutation, useDeletePlaybookRuleMutation, useMergePlaybookRulesMutation, usePatchPlaybookRuleMutation, usePlaybookRules } from "../../api/playbook";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { CausalPlaybookPacksCard } from "./CausalPlaybookPacksCard";
import { PlaybookLineageDrawer } from "./PlaybookLineageDrawer";
import { PromptPreviewDrawer } from "./PromptPreviewDrawer";

const DOMAINS: PlaybookDomain[] = [
  "hook", "template", "voiceover", "caption", "cta_placement",
  "landing_page", "email_subject", "affiliate_offer", "posting_slot", "carousel",
];

const STATUSES: PlaybookRuleStatus[] = ["hypothesis", "testing", "proven_winner", "retired_fatigued"];

export function PlaybookSubView() {
  const [domainFilter, setDomainFilter] = useState<PlaybookDomain | "">("");
  const [statusFilter, setStatusFilter] = useState<PlaybookRuleStatus | "">("");
  const [search, setSearch] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  const [newDomain, setNewDomain] = useState<PlaybookDomain>("hook");
  const [newNiche, setNewNiche] = useState("tech-ai");
  const [newPlatform, setNewPlatform] = useState("YouTube Shorts");
  const [newRuleText, setNewRuleText] = useState("");
  const [newAntiPattern, setNewAntiPattern] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergeText, setMergeText] = useState("");
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [replaceText, setReplaceText] = useState("");
  const [lineageRuleId, setLineageRuleId] = useState<string | null>(null);

  const rulesQuery = usePlaybookRules(true, {
    domain: domainFilter,
    status: statusFilter,
    q: search,
  });
  const createMutation = useCreatePlaybookRuleMutation();
  const patchMutation = usePatchPlaybookRuleMutation();
  const mergeMutation = useMergePlaybookRulesMutation();
  const deleteMutation = useDeletePlaybookRuleMutation();

  const rules = rulesQuery.data?.rules || [];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddRule = () => {
    if (newRuleText.trim().length < 4) return;
    createMutation.mutate(
      {
        domain: newDomain,
        niche: newNiche.trim() || null,
        platform: newPlatform.trim() || null,
        ruleText: newRuleText.trim(),
        isAntiPattern: newAntiPattern,
        status: newAntiPattern ? "retired_fatigued" : "hypothesis",
        rationale: "Added via SelfMem Playbook Editor",
      },
      { onSuccess: () => setNewRuleText("") }
    );
  };

  const handleMerge = () => {
    if (selectedIds.length < 2 || mergeText.trim().length < 4) return;
    mergeMutation.mutate(
      {
        sourceRuleIds: selectedIds,
        mergedRuleText: mergeText.trim(),
        rationale: "Consolidated overlapping rules via Playbook UI",
      },
      {
        onSuccess: () => {
          setSelectedIds([]);
          setMergeText("");
        },
      }
    );
  };

  const renderStatusColor = (rule: PlaybookRuleRecord) => {
    if (rule.status === "proven_winner") return "text-[#10B981] bg-[#10B981]/15";
    if (rule.status === "retired_fatigued" || rule.isAntiPattern)
      return "text-[#E1392B] bg-[#E1392B]/15";
    if (rule.status === "testing") return "text-[#F59E0B] bg-[#F59E0B]/15";
    return "text-sky-500 bg-sky-500/15";
  };

  return (
    <div className="p-5 space-y-5">
      <CausalPlaybookPacksCard />
      {/* Add Rule + Filter Toolbar */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="action"
          title="SelfMem Playbook Rules"
          detail="Auditable memory lifecycle: hypothesis → testing → proven_winner → retired_fatigued"
          rightSlot={
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#E1392B] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#E1392B]" />
              <span>Prompt Compiler Preview</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <select
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value as PlaybookDomain)}
            aria-label="New rule domain"
            className="md:col-span-2 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          >
            {DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newNiche}
            onChange={(e) => setNewNiche(e.target.value)}
            placeholder="niche"
            className="md:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          />
          <input
            type="text"
            value={newPlatform}
            onChange={(e) => setNewPlatform(e.target.value)}
            placeholder="platform"
            className="md:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          />
          <input
            type="text"
            value={newRuleText}
            onChange={(e) => setNewRuleText(e.target.value)}
            placeholder="Add SelfMem rule (e.g. Open with proof frame in <2.5s)..."
            className="md:col-span-4 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          />
          <button
            type="button"
            disabled={createMutation.isPending || newRuleText.trim().length < 4}
            onClick={handleAddRule}
            className="md:col-span-2 h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] inline-flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Rule</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={newAntiPattern}
              onChange={(e) => setNewAntiPattern(e.target.checked)}
            />
            <span>Mark as Anti-Pattern to avoid</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as PlaybookDomain | "")}
              aria-label="Filter by domain"
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
            >
              <option value="">All domains</option>
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PlaybookRuleStatus | "")}
              aria-label="Filter by status"
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rules..."
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
            />
          </div>
        </div>

        {selectedIds.length >= 2 && (
          <div className="p-2.5 rounded-xs border border-[#F59E0B]/40 bg-amber-500/10 flex flex-wrap items-center gap-2 text-xs">
            <GitMerge className="w-4 h-4 text-[#F59E0B]" />
            <span className="font-mono text-[11px] font-semibold">
              Merge {selectedIds.length} rules:
            </span>
            <input
              type="text"
              value={mergeText}
              onChange={(e) => setMergeText(e.target.value)}
              placeholder="Combined consolidated rule text..."
              className="flex-1 min-w-[200px] h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs"
            />
            <button
              type="button"
              disabled={mergeMutation.isPending || mergeText.trim().length < 4}
              onClick={handleMerge}
              className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold disabled:opacity-50"
            >
              Merge Rules
            </button>
          </div>
        )}
      </section>

      {/* Rules List */}
      <section className="space-y-2">
        {rules.map((rule) => {
          const confPct = Math.round(rule.confidenceScore * 100);
          return (
            <div
              key={rule.id}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(rule.id)}
                    onChange={() => toggleSelect(rule.id)}
                    aria-label={`Select rule ${rule.id}`}
                    className="mt-1"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span className="px-1.5 py-0.2 rounded-[2px] bg-[#080A0F]/10 dark:bg-white/10 uppercase font-bold">
                        {rule.domain}
                      </span>
                      <span className={`px-1.5 py-0.2 rounded-[2px] uppercase font-bold ${renderStatusColor(rule)}`}>
                        {rule.isAntiPattern ? `ANTI-PATTERN · ${rule.status}` : rule.status}
                      </span>
                      {rule.niche && <span className="text-slate-500">niche:{rule.niche}</span>}
                      {rule.platform && <span className="text-slate-500">plat:{rule.platform}</span>}
                      {rule.supersedesId && (
                        <span className="px-1.5 py-0.2 rounded-[2px] border border-sky-500/40 text-sky-500">
                          Supersedes {rule.supersedesId}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                      {rule.ruleText}
                    </div>
                    {rule.rationale && (
                      <div className="text-[11px] text-slate-500">{rule.rationale}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={patchMutation.isPending || rule.status === "proven_winner"}
                    onClick={() => patchMutation.mutate({ id: rule.id, action: "promote" })}
                    title="Promote lifecycle status"
                    className="h-7 px-2 rounded-xs border border-[#10B981]/40 bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <ArrowUp className="w-3 h-3" /><span>Promote</span>
                  </button>
                  <button
                    type="button"
                    disabled={patchMutation.isPending}
                    onClick={() => patchMutation.mutate({ id: rule.id, action: "demote" })}
                    title="Demote lifecycle status"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#F59E0B]"
                  >
                    <ArrowDown className="w-3 h-3" /><span>Demote</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineageRuleId(rule.id)}
                    title="Inspect supersession lineage & rollback"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B]"
                  >
                    <GitBranch className="w-3 h-3" /><span>Lineage</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingId(replacingId === rule.id ? null : rule.id);
                      setReplaceText(rule.ruleText);
                    }}
                    title="Replace with superseding rule"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-sky-500"
                  >
                    <RefreshCw className="w-3 h-3" /><span>Replace</span>
                  </button>
                  <button
                    type="button"
                    disabled={patchMutation.isPending}
                    onClick={() => patchMutation.mutate({ id: rule.id, action: "retire", isAntiPattern: true })}
                    title="Retire as fatigued anti-pattern"
                    className="h-7 px-2 rounded-xs border border-[#F59E0B]/40 text-amber-700 dark:text-[#F59E0B] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Ban className="w-3 h-3" /><span>Retire</span>
                  </button>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(rule.id)}
                    aria-label={`Delete playbook rule ${rule.id}`}
                    title="Delete rule"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-500 hover:text-[#E1392B]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Confidence & Sample Size Meter */}
              <div className="flex items-center gap-3 font-mono text-[10px] text-slate-500">
                <div className="flex items-center gap-2 flex-1 max-w-xs">
                  <span>Conf {confPct}%</span>
                  <div className="flex-1 h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${confPct}%` }} />
                  </div>
                </div>
                <span className="tabular-nums">n={rule.sampleSize}</span>
                <span className="tabular-nums">
                  lift {rule.liftPct >= 0 ? "+" : ""}
                  {rule.liftPct}%
                </span>
              </div>

              {replacingId === rule.id && (
                <div className="pt-2 flex items-center gap-2">
                  <input
                    type="text"
                    value={replaceText}
                    onChange={(e) => setReplaceText(e.target.value)}
                    className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
                  />
                  <button
                    type="button"
                    disabled={patchMutation.isPending || replaceText.trim().length < 4}
                    onClick={() =>
                      patchMutation.mutate(
                        {
                          id: rule.id,
                          action: "replace",
                          ruleText: replaceText.trim(),
                          rationale: `Supersedes ${rule.id}`,
                        },
                        { onSuccess: () => setReplacingId(null) }
                      )
                    }
                    className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold"
                  >
                    Confirm Replace
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {rules.length === 0 && (
          <div className="p-8 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center text-xs text-slate-500">
            No Playbook rules match the active filters. Add a rule above or promote feedback from Training Studio.
          </div>
        )}
      </section>

      <PromptPreviewDrawer open={previewOpen} onClose={() => setPreviewOpen(false)} />
      <PlaybookLineageDrawer ruleId={lineageRuleId} onClose={() => setLineageRuleId(null)} />
    </div>
  );
}
