import {
  CheckCircle2,
  Copy,
  Film,
  Loader2,
  MessageSquareText,
  Rocket,
  Send,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import type {
  BuyingIntentCommentRecord,
  CommentAnalysisResult,
  CounterClipResult,
} from "../../../shared/types";
import {
  useAnalyzeCommentsMutation,
  useBuyingIntentInbox,
  useCounterClipMutation,
  useDraftReplyMutation,
} from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

interface AudienceCommentsSubViewProps {
  onClipCreated: (result: CounterClipResult) => void;
}

export function AudienceCommentsSubView({
  onClipCreated,
}: AudienceCommentsSubViewProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const launchMissionFromContext = useUiStore((s) => s.launchMissionFromContext);
  const analyzeMutation = useAnalyzeCommentsMutation();
  const inboxQuery = useBuyingIntentInbox(true);
  const draftMutation = useDraftReplyMutation();
  const counterClipMutation = useCounterClipMutation();

  const [niche, setNiche] = useState("tech-ai");
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [topicQuery, setTopicQuery] = useState("local AI editing workflow & caption retention");
  const [rawComments, setRawComments] = useState(
    "@maya_builds: What tool is this and how much does it cost?\n@alex_edits: Where is the link to that checklist template?\n@sam_creator: Keep captions above the bottom description bar!"
  );
  const [analysis, setAnalysis] = useState<CommentAnalysisResult | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string>("");
  const [editedReplies, setEditedReplies] = useState<Record<string, string>>({});

  const inboxComments = inboxQuery.data?.comments || [];
  const offers = inboxQuery.data?.offers || [];

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    analyzeMutation.mutate(
      { niche, platform, topicQuery, rawComments },
      {
        onSuccess: (res) => {
          setAnalysis(res);
          pushToast({
            title: "Comment thread analyzed",
            detail: `${res.breakdown.positivePct}% positive · ${res.buyingIntentComments.length} buying-intent comments queued`,
            tone: "emerald",
          });
        },
      }
    );
  };

  const handleReplyAction = (
    comment: BuyingIntentCommentRecord,
    action: "draft" | "approve" | "copy" | "promote_idea"
  ) => {
    const currentText = editedReplies[comment.id] ?? comment.draftReply ?? "";
    if (action === "copy" && currentText && typeof navigator !== "undefined") {
      void navigator.clipboard?.writeText(currentText);
    }
    draftMutation.mutate(
      {
        commentId: comment.id,
        commentText: comment.commentText,
        authorHandle: comment.authorHandle,
        niche: comment.niche || niche,
        platform: comment.platform,
        offerId: selectedOfferId || null,
        action,
        ...(action !== "draft" && currentText ? { draftReply: currentText } : {}),
      },
      {
        onSuccess: (res) => {
          setEditedReplies((prev) => ({ ...prev, [comment.id]: res.draftReply }));
          pushToast({
            title:
              action === "promote_idea"
                ? "Objection promoted to Commander Deck"
                : action === "approve"
                  ? "Reply approved & saved"
                  : action === "copy"
                    ? "Reply copied & logged"
                    : "Brand-Voice reply drafted",
            detail: res.matchedSlug
              ? `Linked ${res.matchedSlug} (${res.matchedOffer})`
              : res.draftReply,
            tone: "emerald",
          });
        },
      }
    );
  };

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Sentiment & Pain-Point Analyzer */}
      <section className="xl:col-span-6 p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Sentiment, Editing Styles & Pain-Point Analyzer"
          detail="Detect editing fatigue + viewer idea requests + buyer intent"
        />

        <form onSubmit={handleAnalyze} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="tech-ai">AI & Tech</option>
              <option value="finance">Finance</option>
              <option value="gaming">Gaming</option>
              <option value="podcasts">Podcasts</option>
            </select>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
            </select>
            <input
              type="text"
              value={topicQuery}
              onChange={(e) => setTopicQuery(e.target.value)}
              placeholder="Topic focus..."
              className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>

          <textarea
            rows={4}
            value={rawComments}
            onChange={(e) => setRawComments(e.target.value)}
            placeholder="Paste comment thread (one per line) to extract sentiment, pain points & buyer intent..."
            className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />

          <button
            type="submit"
            disabled={analyzeMutation.isPending}
            className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
          >
            {analyzeMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageSquareText className="w-3.5 h-3.5" />
            )}
            <span>Analyze Sentiment &amp; Buying Intent</span>
          </button>
        </form>

        {analysis && (
          <div className="space-y-3 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-[#10B981]">POS {analysis.breakdown.positivePct}%</span>
                <span className="text-[#F59E0B]">POLAR {analysis.breakdown.polarizingPct}%</span>
                <span className="text-[#E1392B]">NEG {analysis.breakdown.negativePct}%</span>
              </div>
              <div className="h-2 w-full rounded-xs overflow-hidden flex bg-slate-200 dark:bg-[#0E1117]">
                <div
                  style={{ width: `${analysis.breakdown.positivePct}%` }}
                  className="bg-[#10B981]"
                />
                <div
                  style={{ width: `${analysis.breakdown.polarizingPct}%` }}
                  className="bg-[#F59E0B]"
                />
                <div
                  style={{ width: `${analysis.breakdown.negativePct}%` }}
                  className="bg-[#E1392B]"
                />
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {analysis.breakdown.executiveSummary}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-[10px] text-slate-500">
                EDITING STYLE VERDICTS
              </div>
              {analysis.styleScores.map((s) => (
                <div
                  key={s.styleName}
                  className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                      {s.styleName}
                    </div>
                    <div className="text-[11px] text-slate-500">{s.directorAdjustment}</div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold uppercase ${
                      s.verdict === "loved"
                        ? "text-[#10B981]"
                        : s.verdict === "polarizing"
                          ? "text-[#F59E0B]"
                          : "text-[#E1392B]"
                    }`}
                  >
                    {s.sentimentScore} · {s.verdict}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-[10px] text-slate-500">
                VIDEO IDEA REQUESTS &amp; PAIN POINTS
              </div>
              {analysis.videoIdeaRequests.map((idea) => (
                <div
                  key={idea}
                  className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-700 dark:text-slate-200">{idea}</span>
                  <button
                    type="button"
                    onClick={() =>
                      counterClipMutation.mutate(
                        {
                          rivalTitle: idea,
                          niche: analysis.niche,
                          platform: analysis.platform,
                          hookMechanic: analysis.breakdown.directorDirective,
                        },
                        { onSuccess: (res) => onClipCreated(res) }
                      )
                    }
                    className="h-7 px-2.5 rounded-xs bg-[#0B1120] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Film className="w-3 h-3 text-[#E1392B]" />
                    <span>Create Clip</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right: Buying-Intent Comment Inbox */}
      <section className="xl:col-span-6 p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="telemetry"
          title="Buying-Intent Comment Inbox (V2.1 Auto-DM Prep)"
          detail="Flags price/link/tool questions & drafts SelfMem + Brand Voice /go replies"
          rightSlot={
            <select
              value={selectedOfferId}
              onChange={(e) => setSelectedOfferId(e.target.value)}
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
            >
              <option value="">Auto-match offer</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.partnerName}
                </option>
              ))}
            </select>
          }
        />

        {inboxComments.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No buying-intent comments queued yet. Analyze a thread on the left to detect price, link, or tool questions.
          </div>
        ) : (
          <div className="space-y-3">
            {inboxComments.map((item) => {
              const replyValue = editedReplies[item.id] ?? item.draftReply ?? "";
              return (
                <article
                  key={item.id}
                  className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                      {item.authorHandle} · {item.platform}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded-xs bg-[#10B981]/15 text-[#10B981] font-semibold">
                        INTENT {item.intentScore} · "{item.matchedTrigger}"
                      </span>
                      {item.matchedSlug && (
                        <span className="text-sky-500">{item.matchedSlug}</span>
                      )}
                      <span className="uppercase text-slate-400">{item.approvalStatus}</span>
                    </div>
                  </div>

                  <p className="text-[#0B1120] dark:text-[#F8FAFC] font-medium">
                    "{item.commentText}"
                  </p>

                  <textarea
                    rows={2}
                    value={replyValue}
                    onChange={(e) =>
                      setEditedReplies((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Draft reply referencing /go or /lp slug..."
                    className="w-full p-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={draftMutation.isPending}
                      onClick={() => handleReplyAction(item, "draft")}
                      className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[#E1392B]" />
                      <span>Draft Reply</span>
                    </button>
                    <button
                      type="button"
                      disabled={draftMutation.isPending}
                      onClick={() => handleReplyAction(item, "approve")}
                      className="h-7 px-2.5 rounded-xs bg-[#10B981] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={draftMutation.isPending}
                      onClick={() => handleReplyAction(item, "copy")}
                      className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      disabled={draftMutation.isPending}
                      onClick={() => handleReplyAction(item, "promote_idea")}
                      className="h-7 px-2.5 rounded-xs border border-[#E1392B]/40 text-[#E1392B] text-[11px] font-semibold inline-flex items-center gap-1 ml-auto"
                    >
                      <Send className="w-3 h-3" />
                      <span>Promote Objection to Idea</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchMissionFromContext({
                          prompt: `Answer high-intent comment from ${item.authorHandle}: "${item.commentText}"`,
                          nicheFocus: item.niche || niche,
                          sourceLabel: `Buying Comment (${item.authorHandle})`,
                          targetOfferId: selectedOfferId || undefined,
                        })
                      }
                      className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Rocket className="w-3 h-3" />
                      <span>Launch Mission</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
