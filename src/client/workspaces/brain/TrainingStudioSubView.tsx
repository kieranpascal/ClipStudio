import { ArrowUpRight, BookmarkPlus, Search, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { useState } from "react";
import type { PlaybookDomain } from "../../../shared/types";
import {
  useBrainFeedback,
  useCreateSwipeEntryMutation,
  useDeleteSwipeEntryMutation,
  usePromoteFeedbackMutation,
  useSwipeFile,
} from "../../api/playbook";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

const SWIPE_DOMAINS: PlaybookDomain[] = [
  "hook",
  "caption",
  "email_subject",
  "landing_page",
  "template",
  "cta_placement",
  "affiliate_offer",
  "carousel",
];

export function TrainingStudioSubView() {
  const [swipeSearch, setSwipeSearch] = useState("");
  const [swipeDomainFilter, setSwipeDomainFilter] = useState("");
  const [newDomain, setNewDomain] = useState<PlaybookDomain>("hook");
  const [newNiche, setNewNiche] = useState("tech-ai");
  const [newPlatform, setNewPlatform] = useState("YouTube Shorts");
  const [newContent, setNewContent] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newUrl, setNewUrl] = useState("");

  const feedbackQuery = useBrainFeedback(true);
  const swipeQuery = useSwipeFile(true, {
    domain: swipeDomainFilter || undefined,
    q: swipeSearch || undefined,
  });
  const promoteMutation = usePromoteFeedbackMutation();
  const createSwipeMutation = useCreateSwipeEntryMutation();
  const deleteSwipeMutation = useDeleteSwipeEntryMutation();

  const feedbackItems = (feedbackQuery.data?.feedback || []).filter(
    (f) => f.entryType !== "swipe_file"
  );
  const swipeEntries = swipeQuery.data?.entries || [];

  const handleAddSwipe = () => {
    if (newContent.trim().length < 3) return;
    createSwipeMutation.mutate(
      {
        domain: newDomain,
        niche: newNiche.trim() || undefined,
        platform: newPlatform.trim() || undefined,
        contentText: newContent.trim(),
        userNote: newNote.trim() || undefined,
        sourceUrl: newUrl.trim() || undefined,
      },
      {
        onSuccess: () => {
          setNewContent("");
          setNewNote("");
          setNewUrl("");
        },
      }
    );
  };

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Feedback Inbox */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Copilot & Studio Feedback Inbox"
          detail={`${feedbackItems.length} 👍/👎 items · 1-click promote to SelfMem hypothesis`}
        />

        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {feedbackItems.map((item) => {
            const isUp = item.entryType === "thumbs_up";
            const isDown = item.entryType === "thumbs_down";
            return (
              <div
                key={item.id}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span
                    className={`inline-flex items-center gap-1 font-bold uppercase ${
                      isUp
                        ? "text-[#10B981]"
                        : isDown
                          ? "text-[#E1392B]"
                          : "text-[#F59E0B]"
                    }`}
                  >
                    {isUp && <ThumbsUp className="w-3 h-3" />}
                    {isDown && <ThumbsDown className="w-3 h-3" />}
                    <span>
                      {item.entryType} · {item.domain || "copilot"}
                    </span>
                  </span>
                  <span className="text-slate-500">{item.createdAt.slice(0, 10)}</span>
                </div>

                <div className="text-[#0B1120] dark:text-[#F8FAFC] whitespace-pre-wrap">
                  {item.contentText}
                </div>
                {item.userNote && (
                  <div className="text-[11px] text-slate-500 italic">
                    Note: {item.userNote}
                  </div>
                )}

                <div className="pt-1 flex items-center justify-between gap-2">
                  {item.processedIntoRuleId ? (
                    <span className="px-2 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981] font-mono text-[10px] font-semibold">
                      Promoted → {item.processedIntoRuleId}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={promoteMutation.isPending}
                      onClick={() => promoteMutation.mutate({ feedbackId: item.id })}
                      className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#c83024] disabled:opacity-50"
                    >
                      <ArrowUpRight className="w-3 h-3" />
                      <span>Promote to Playbook</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {feedbackItems.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">
              No Copilot 👍/👎 ratings logged yet. Rate any Copilot reply in the right-rail drawer.
            </div>
          )}
        </div>
      </section>

      {/* Swipe File Vault */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Swipe File Vault"
          detail={`${swipeEntries.length} benchmarks injected into Prompt Compiler & Reflection`}
        />

        <div className="space-y-2 p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value as PlaybookDomain)}
              aria-label="Swipe domain"
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            >
              {SWIPE_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newNiche}
              onChange={(e) => setNewNiche(e.target.value)}
              placeholder="niche (e.g. tech-ai)"
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              type="text"
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value)}
              placeholder="platform (e.g. TikTok)"
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
          </div>

          <textarea
            rows={2}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Paste winning hook, script, email subject, landing headline, or competitor transcript..."
            className="w-full p-2 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] resize-none"
          />

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Why it works (optional note)"
              className="sm:col-span-5 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              type="text"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="Source URL (optional)"
              className="sm:col-span-4 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <button
              type="button"
              disabled={createSwipeMutation.isPending || newContent.trim().length < 3}
              onClick={handleAddSwipe}
              className="sm:col-span-3 h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#c83024] disabled:opacity-50"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save Swipe</span>
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={swipeSearch}
              onChange={(e) => setSwipeSearch(e.target.value)}
              placeholder="Search Swipe File vault..."
              className="w-full h-7 pl-8 pr-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>
          <select
            value={swipeDomainFilter}
            onChange={(e) => setSwipeDomainFilter(e.target.value)}
            aria-label="Filter swipe file domain"
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="">All domains</option>
            {SWIPE_DOMAINS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
          {swipeEntries.map((entry) => (
            <div
              key={entry.id}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="text-[#10B981] font-bold uppercase">
                  {entry.domain || "hook"} · {entry.niche || "general"}
                  {entry.platform ? ` · ${entry.platform}` : ""}
                </span>
                <div className="flex items-center gap-1.5">
                  {!entry.processedIntoRuleId && (
                    <button
                      type="button"
                      disabled={promoteMutation.isPending}
                      onClick={() => promoteMutation.mutate({ feedbackId: entry.id })}
                      className="px-1.5 py-0.5 rounded-[2px] border border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/10 font-semibold"
                    >
                      Distill Rule
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deleteSwipeMutation.isPending}
                    onClick={() => deleteSwipeMutation.mutate(entry.id)}
                    aria-label={`Delete swipe entry ${entry.id}`}
                    className="p-1 text-slate-400 hover:text-[#E1392B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-[#0B1120] dark:text-[#F8FAFC] whitespace-pre-wrap">
                {entry.contentText}
              </div>
              {entry.userNote && (
                <div className="text-[11px] text-slate-500">{entry.userNote}</div>
              )}
            </div>
          ))}

          {swipeEntries.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-500">
              No Swipe File entries yet. Add winning hooks, subjects, or competitor transcripts above.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
