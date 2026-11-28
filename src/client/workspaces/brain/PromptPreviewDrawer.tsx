import { Eye, Sparkles, X } from "lucide-react";
import { useState } from "react";
import type { PlaybookDomain } from "../../../shared/types";
import { usePromptPreview, useReflectDraftMutation } from "../../api/playbook";
import { useDialogA11y } from "../../hooks/useDialogA11y";

const DOMAINS: PlaybookDomain[] = [
  "hook",
  "template",
  "voiceover",
  "caption",
  "cta_placement",
  "landing_page",
  "email_subject",
  "affiliate_offer",
  "posting_slot",
  "carousel",
];

export function PromptPreviewDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [domain, setDomain] = useState<PlaybookDomain>("hook");
  const [niche, setNiche] = useState("tech-ai");
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [topic, setTopic] = useState("3-Second Retention Shift with Local AI");
  const [draft, setDraft] = useState("");

  const previewQuery = usePromptPreview(open, {
    domain,
    niche: niche || undefined,
    platform: platform || undefined,
  });
  const reflectMutation = useReflectDraftMutation();

  useDialogA11y(open, onClose);

  if (!open) return null;

  const compiled = previewQuery.data?.compiled;
  const trace = reflectMutation.data?.trace;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Prompt Compiler Preview and Reflection Sandbox"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-white dark:bg-[#151922] border-l border-[#CDD5E0] dark:border-[#252C3B] flex flex-col"
      >
        <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#E1392B]" />
            <span className="font-display text-sm font-bold">
              Prompt Compiler Preview & 2-Pass Reflection Sandbox
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prompt preview drawer"
            className="p-1 rounded-xs text-slate-500 hover:text-[#E1392B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value as PlaybookDomain)}
              aria-label="Preview domain"
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              {DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="niche (e.g. tech-ai)"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              type="text"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="platform (e.g. TikTok)"
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>

          {compiled && (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                <span>
                  {compiled.provenWinners.length} proven winners · {compiled.antiPatterns.length} anti-patterns ·{" "}
                  {compiled.swipeReferences.length} swipe refs
                </span>
                <span>~{compiled.tokenEstimate} tokens</span>
              </div>
              <pre className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                {compiled.compiledText}
              </pre>
            </div>
          )}

          {/* Grounded 2-Pass Reflection Tester */}
          <div className="pt-3 border-t border-[#CDD5E0] dark:border-[#252C3B] space-y-2.5">
            <div className="font-mono text-[11px] font-bold text-[#E1392B] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test Bounded 2-Pass Grounded Reflection</span>
            </div>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic or clip title..."
              className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Optional initial draft to critique (leave blank to auto-draft Pass 0)..."
              className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] resize-none"
            />
            <button
              type="button"
              disabled={reflectMutation.isPending || topic.trim().length < 2}
              onClick={() =>
                reflectMutation.mutate({
                  domain,
                  niche: niche || undefined,
                  platform: platform || undefined,
                  topic: topic.trim(),
                  ...(draft.trim() ? { draft: draft.trim() } : {}),
                  maxPasses: 2,
                })
              }
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold hover:bg-[#c83024] disabled:opacity-50"
            >
              {reflectMutation.isPending ? "Reflecting..." : "Run 2-Pass Grounded Reflection"}
            </button>

            {trace && (
              <div className="p-3 rounded-xs border border-[#10B981]/40 bg-emerald-500/5 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#10B981]">
                  <span>
                    FINAL SCORE {trace.finalScore}/100 · PASSES {trace.passesUsed} · {trace.provider}
                  </span>
                  <span>{trace.rulesApplied.length} rules checked</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#0B1120] dark:text-[#F8FAFC]">
                  {trace.finalOutput}
                </pre>
                <div className="space-y-1">
                  {trace.critiqueNotes.map((c) => (
                    <div key={c.pass} className="font-mono text-[10px] text-slate-500">
                      Pass {c.pass}: score {c.score}/100 ({c.adopted ? "adopted" : "kept best"}) — {c.revisionFocus}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
