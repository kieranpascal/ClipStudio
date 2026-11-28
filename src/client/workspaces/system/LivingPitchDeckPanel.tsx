import { ChevronLeft, ChevronRight, Download, Edit3, ExternalLink, FileText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { type VisualDiagramKey, getVisualDiagramDataUri } from "../../../shared/registry";
import { useLivingPitchDeckQuery, useUpdatePitchSlideMutation } from "../../api/studioAcademyPitch";
import { useUiStore } from "../../stores/uiStore";

export function LivingPitchDeckPanel() {
  const { pushToast } = useUiStore();
  const deckQuery = useLivingPitchDeckQuery();
  const updateSlideMut = useUpdatePitchSlideMutation();

  const [slideIdx, setSlideIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");

  const deck = deckQuery.data;
  const slides = deck?.slides || [];
  const current = slides[Math.min(slideIdx, Math.max(0, slides.length - 1))] || null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (editing) return;
      if (e.key === "ArrowRight" && slides.length > 0) {
        setSlideIdx((prev) => (prev + 1) % slides.length);
      } else if (e.key === "ArrowLeft" && slides.length > 0) {
        setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, slides.length]);

  if (deckQuery.isLoading || !deck || !current) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
        <span>Assembling Living Pitch Deck from SQLite &amp; Registry...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5">
          <div className="font-mono text-[10px] text-[#E1392B] font-bold">
            AUTO-GROWING LIVING PITCH DECK · {deck.liveFeaturesCount} LIVE FEATURES · {deck.plannedFeaturesCount} PLANNED · {deck.liveToolsCount} TOOLS
          </div>
          <div className="font-display font-bold text-sm">{deck.title}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{showNotes ? "Hide Notes" : "Presenter Notes"}</span>
          </button>
          <a
            href="/api/academy/pitch-deck/export-html"
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Export Printable HTML</span>
          </a>
          <a
            href="/pitch"
            target="_blank"
            rel="noreferrer"
            className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1"
          >
            <span>Open Shareable /pitch</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <aside className="lg:col-span-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] divide-y divide-[#E2E8F0] dark:divide-[#1E2432] max-h-[540px] overflow-y-auto">
          {slides.map((s, i) => (
            <button
              key={s.slideKey}
              type="button"
              onClick={() => {
                setSlideIdx(i);
                setEditing(false);
              }}
              className={`w-full px-3 py-2.5 text-left text-xs flex items-start gap-2 ${
                i === slideIdx ? "bg-[#E1392B]/12 border-l-2 border-[#E1392B]" : "hover:bg-[#F3F5F8] dark:hover:bg-[#0E1117]"
              }`}
            >
              <span className="font-mono text-[10px] text-[#E1392B] font-bold">
                {String(s.slideNumber).padStart(2, "0")}
              </span>
              <span className="font-semibold line-clamp-2">{s.title}</span>
            </button>
          ))}
        </aside>

        <section className="lg:col-span-9 p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] text-[#E1392B] font-bold">
              {current.category.toUpperCase()} · SLIDE {current.slideNumber} OF {slides.length}
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (!editing) {
                    setDraftTitle(current.title);
                    setDraftBody(current.bodyMarkdown);
                  }
                  setEditing((v) => !v);
                }}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
              >
                <Edit3 className="w-3 h-3" />
                <span>{editing ? "Cancel" : "Customize Slide"}</span>
              </button>
              <button
                type="button"
                aria-label="Previous Slide"
                onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next Slide"
                onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                className="h-7 px-2 rounded-xs bg-[#E1392B] text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {editing ? (
            <div className="space-y-2 p-3 rounded-xs border border-[#252C3B] bg-[#0E1117] text-xs">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full h-8 px-2 rounded-xs border border-[#252C3B] bg-[#151922] text-white font-semibold"
              />
              <textarea
                rows={3}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                className="w-full p-2 rounded-xs border border-[#252C3B] bg-[#151922] text-slate-200"
              />
              <button
                type="button"
                disabled={updateSlideMut.isPending}
                onClick={async () => {
                  await updateSlideMut.mutateAsync({
                    slideKey: current.slideKey,
                    patch: { title: draftTitle, bodyMarkdown: draftBody },
                  });
                  setEditing(false);
                  pushToast({ title: "Pitch Slide Saved", detail: current.slideKey, tone: "emerald" });
                }}
                className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold"
              >
                Save Custom Slide
              </button>
            </div>
          ) : (
            <>
              <div>
                <h3 className="font-display text-xl font-bold">{current.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{current.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                <div className="xl:col-span-7 space-y-3 text-xs">
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{current.bodyMarkdown}</p>
                  <ul className="space-y-1.5 list-disc pl-4 text-slate-700 dark:text-slate-200">
                    {current.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {current.metrics.map((m) => (
                      <div
                        key={m.label}
                        className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                      >
                        <div className="font-mono text-[9px] text-slate-500 flex justify-between gap-1">
                          <span>{m.label}</span>
                          <span className="text-[#10B981]">{m.badge}</span>
                        </div>
                        <div className="font-mono text-base font-bold mt-0.5">{m.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="xl:col-span-5 rounded-xs border border-[#252C3B] bg-[#0B0E14] p-2">
                  <img
                    src={getVisualDiagramDataUri((current.visualKey as VisualDiagramKey) || "pitch_academy")}
                    alt={current.title}
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            </>
          )}

          {showNotes && (
            <div className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] font-mono text-slate-500">
              PRESENTER NOTE: {current.presenterNotes}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
