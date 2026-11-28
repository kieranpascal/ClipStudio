import { Film, Loader2, Plus, Save, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  ClipRecord,
  FacelessStyleId,
  LongFormBlueprintRecord,
  LongFormShotItem,
} from "../../../shared/types";
import {
  useBuildFacelessShortMutation,
  useDeleteLongFormMutation,
  useGraduateLongFormMutation,
  useLongFormOverviewQuery,
  useUpdateLongFormMutation,
} from "../../api/vodLongform";
import { useUiStore } from "../../stores/uiStore";

const FACELESS_STYLES: Array<{ id: FacelessStyleId; label: string }> = [
  { id: "authority-tech", label: "Authority Breakdown" },
  { id: "reddit-debate", label: "Reddit / X Debate" },
  { id: "mystery-doc", label: "60s Micro-Doc" },
  { id: "split-loop", label: "Split-Screen Loop" },
];

export function LongFormSubView({
  clips,
  onOpenClip,
}: {
  clips: ClipRecord[];
  onOpenClip: (clip: ClipRecord) => void;
}) {
  const [facelessTopic, setFacelessTopic] = useState("");
  const [facelessStyle, setFacelessStyle] = useState<FacelessStyleId>("authority-tech");
  const [facelessNotes, setFacelessNotes] = useState("");
  const [graduateClipId, setGraduateClipId] = useState(clips[0]?.id || "");
  const [targetMin, setTargetMin] = useState(12);
  const [selectedBpId, setSelectedBpId] = useState("");

  const { pushToast } = useUiStore();
  const overviewQuery = useLongFormOverviewQuery();
  const buildFaceless = useBuildFacelessShortMutation();
  const graduateMut = useGraduateLongFormMutation();
  const updateMut = useUpdateLongFormMutation();
  const deleteMut = useDeleteLongFormMutation();

  const blueprints: LongFormBlueprintRecord[] = overviewQuery.data?.blueprints || [];
  const offers = overviewQuery.data?.offers || [];
  const pages = overviewQuery.data?.landingPages || [];
  const activeBp =
    blueprints.find((b) => b.id === selectedBpId) || blueprints[0] || null;

  const [editTitle, setEditTitle] = useState("");
  const [editScript, setEditScript] = useState("");
  const [editSponsor, setEditSponsor] = useState("");
  const [editOfferId, setEditOfferId] = useState("");
  const [editLpId, setEditLpId] = useState("");

  useEffect(() => {
    if (!activeBp) return;
    setSelectedBpId(activeBp.id);
    setEditTitle(activeBp.longFormTitle);
    setEditScript(activeBp.fullScript || "");
    setEditSponsor(activeBp.sponsorSlotNote || "");
    setEditOfferId(activeBp.linkedOfferId || "");
    setEditLpId(activeBp.linkedLpId || "");
  }, [activeBp?.id]);

  const rawShots = Array.isArray(activeBp?.shotList) ? activeBp.shotList : [];
  const shotItems = rawShots.filter(
    (s): s is LongFormShotItem => Boolean(s && typeof s === "object" && "shotDescription" in s)
  );

  async function handleBuildFaceless(e: React.FormEvent) {
    e.preventDefault();
    if (!facelessTopic.trim()) return;
    const res = await buildFaceless.mutateAsync({
      topic: facelessTopic.trim(),
      facelessStyle,
      sourceText: facelessNotes.trim(),
    });
    setFacelessTopic("");
    setFacelessNotes("");
    pushToast({ title: "Faceless Short Created", detail: res.clip.title, tone: "emerald" });
    onOpenClip(res.clip);
  }

  return (
    <div className="p-5 space-y-5 text-xs">
      {/* Faceless Builder + 10m+ Graduation Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <form
          onSubmit={handleBuildFaceless}
          className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5"
        >
          <div className="font-mono text-[10px] text-[#E1392B] font-semibold inline-flex items-center gap-1">
            <Wand2 className="w-3.5 h-3.5" />
            <span>FACELESS EDITORIAL SHORT BUILDER</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={facelessTopic}
              onChange={(e) => setFacelessTopic(e.target.value)}
              placeholder="Faceless topic or thesis..."
              className="flex-1 min-w-[180px] h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <select
              value={facelessStyle}
              onChange={(e) => setFacelessStyle(e.target.value as FacelessStyleId)}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            >
              {FACELESS_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={buildFaceless.isPending}
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold"
            >
              {buildFaceless.isPending ? "Building..." : "Build Faceless Short"}
            </button>
          </div>
          <input
            type="text"
            value={facelessNotes}
            onChange={(e) => setFacelessNotes(e.target.value)}
            placeholder="Optional key data points or thread quote..."
            className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
        </form>

        <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5">
          <div className="font-mono text-[10px] text-[#10B981] font-semibold inline-flex items-center gap-1">
            <Film className="w-3.5 h-3.5" />
            <span>SHORTS-TO-10M+ LONG-FORM GRADUATION</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Expand any winning Short into a multi-chapter script, B-roll shot list, -16 LUFS VO cue sheet, and affiliate funnel.
          </p>
          <div className="flex flex-wrap gap-2">
            <select
              value={graduateClipId || clips[0]?.id || ""}
              onChange={(e) => setGraduateClipId(e.target.value)}
              className="flex-1 min-w-[180px] h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            >
              {clips.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.durationSec}s)
                </option>
              ))}
            </select>
            <input
              type="number"
              min={10}
              max={45}
              value={targetMin}
              onChange={(e) => setTargetMin(Math.max(10, Number(e.target.value) || 12))}
              className="w-20 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
            <button
              type="button"
              disabled={graduateMut.isPending || !(graduateClipId || clips[0]?.id)}
              onClick={async () => {
                const res = await graduateMut.mutateAsync({
                  clipId: graduateClipId || clips[0].id,
                  targetDurationMin: targetMin,
                });
                setSelectedBpId(res.blueprint.id);
                pushToast({
                  title: `Graduated to ${res.blueprint.targetDurationMin}m Blueprint`,
                  detail: res.blueprint.longFormTitle,
                  tone: "emerald",
                });
              }}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-white font-semibold inline-flex items-center gap-1"
            >
              {graduateMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Graduate to 10m+</span>
            </button>
          </div>
        </div>
      </div>

      {/* Blueprint List & Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-3.5 space-y-2">
          <div className="font-mono text-[10px] text-slate-500 font-semibold">
            LONG-FORM BLUEPRINTS ({blueprints.length})
          </div>
          {blueprints.map((bp) => (
            <button
              key={bp.id}
              type="button"
              onClick={() => setSelectedBpId(bp.id)}
              className={`w-full p-2.5 rounded-xs border text-left space-y-1 ${
                activeBp?.id === bp.id
                  ? "border-[#E1392B] bg-[#E1392B]/10"
                  : "border-[#DCE2EC] dark:border-[#252C3B]"
              }`}
            >
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-[#E1392B] uppercase">{bp.status}</span>
                <span className="text-[#10B981]">
                  {bp.targetDurationMin}m · ${bp.estLongFormRpmUsd.toFixed(2)} RPM
                </span>
              </div>
              <div className="font-bold line-clamp-2">{bp.longFormTitle}</div>
            </button>
          ))}
        </div>

        <div className="xl:col-span-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-4">
          {!activeBp ? (
            <div className="py-10 text-center text-slate-500">
              Graduate a winning Short above to inspect chapters, shot list, and sponsor funnel.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 min-w-[220px] h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-display text-sm font-bold"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateMut.mutateAsync({
                        id: activeBp.id,
                        patch: {
                          longFormTitle: editTitle,
                          fullScript: editScript,
                          sponsorSlotNote: editSponsor,
                          linkedOfferId: editOfferId || null,
                          linkedLpId: editLpId || null,
                        },
                      });
                      pushToast({ title: "Blueprint saved", tone: "emerald" });
                    }}
                    className="h-8 px-3 rounded-xs bg-[#10B981] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMut.mutate(activeBp.id)}
                    className="h-8 w-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                    aria-label="Delete blueprint"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono text-[10px] text-slate-500">LINKED AFFILIATE OFFER</label>
                  <select
                    value={editOfferId}
                    onChange={(e) => setEditOfferId(e.target.value)}
                    className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
                  >
                    <option value="">None</option>
                    {offers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.partnerName} (${o.estEpcUsd} EPC)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-mono text-[10px] text-slate-500">LINKED BRIDGE PAGE (/lp)</label>
                  <select
                    value={editLpId}
                    onChange={(e) => setEditLpId(e.target.value)}
                    className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
                  >
                    <option value="">None</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        /lp/{p.slug} — {p.headline}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono text-[10px] text-slate-500">CHAPTERS &amp; FULL SCRIPT</label>
                <textarea
                  rows={6}
                  value={editScript}
                  onChange={(e) => setEditScript(e.target.value)}
                  className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px]"
                />
              </div>

              {shotItems.length > 0 && (
                <div className="overflow-x-auto border border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[10px] text-slate-500">
                      <tr>
                        <th className="px-2.5 py-2">Time</th>
                        <th className="px-2.5 py-2">Type</th>
                        <th className="px-2.5 py-2">Shot / B-Roll</th>
                        <th className="px-2.5 py-2">Voiceover Cue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#252C3B]">
                      {shotItems.map((s) => (
                        <tr key={s.id}>
                          <td className="px-2.5 py-2 font-mono">{s.timeRange}</td>
                          <td className="px-2.5 py-2 font-mono text-[#E1392B]">{s.visualType}</td>
                          <td className="px-2.5 py-2">{s.brollCue}</td>
                          <td className="px-2.5 py-2 text-slate-500">{s.voiceoverCue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <input
                type="text"
                value={editSponsor}
                onChange={(e) => setEditSponsor(e.target.value)}
                placeholder="Mid-roll sponsor slot note..."
                className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
