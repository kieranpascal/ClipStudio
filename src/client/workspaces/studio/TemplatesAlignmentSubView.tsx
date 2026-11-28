import { Check, Loader2, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BrandPresetRecord,
  CaptionFontFamily,
  CaptionStylePreset,
  ClipRecord,
  LayoutTemplate,
} from "../../../shared/types";
import {
  useAssetAlignmentQuery,
  useBatchTemplateMutation,
  useInjectAlignedDipsMutation,
  useSaveBrandPresetMutation,
  useStudioCapabilitiesQuery,
} from "../../api/studio";
import { useUiStore } from "../../stores/uiStore";
import { PresetPackPortabilityCard } from "./PresetPackPortabilityCard";

const CORE_TEMPLATES: Array<{ id: LayoutTemplate; name: string; spec: string }> = [
  { id: "split-stack", name: "Split Stack 36/64", spec: "Top cam + bottom 16:9 crop" },
  { id: "fullscreen-pip", name: "Fullscreen + PiP", spec: "Full 9:16 + floating cam" },
  { id: "blurred-backdrop", name: "Intact 16:9 + Blur", spec: "Zero crop over blurred fill" },
  { id: "reaction-focus", name: "Reaction Focus 55/45", spec: "Expanded creator reaction" },
  { id: "dual-cam", name: "Dual-Cam Co-Stream", spec: "Side-by-side dual cameras" },
  { id: "hud-zoom", name: "Killfeed / HUD Zoom", spec: "Split stack + zoomed callout" },
];

export function TemplatesAlignmentSubView({
  clips,
  activeClip,
  onSelectClip,
}: {
  clips: ClipRecord[];
  activeClip: ClipRecord | null;
  onSelectClip: (clipId: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    clips.slice(0, 3).map((c) => c.id)
  );
  const [template, setTemplate] = useState<LayoutTemplate>("split-stack");
  const [captionStyle, setCaptionStyle] = useState<CaptionStylePreset>("kinetic-highlight");
  const [captionFont, setCaptionFont] = useState<CaptionFontFamily>("jakarta");
  const [presetName, setPresetName] = useState("");

  const { pushToast } = useUiStore();
  const capsQuery = useStudioCapabilitiesQuery();
  const alignQuery = useAssetAlignmentQuery(activeClip?.id || null);
  const batchMut = useBatchTemplateMutation();
  const injectMut = useInjectAlignedDipsMutation();
  const savePresetMut = useSaveBrandPresetMutation();

  const presets: BrandPresetRecord[] = capsQuery.data?.brandPresets || [];
  const segments = alignQuery.data?.segments || [];
  const ma30 = alignQuery.data?.ma30Baseline || 78;

  return (
    <div className="p-5 space-y-5 text-xs">
      <PresetPackPortabilityCard />

      {/* 6 Core Templates + Batch Applier */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
              6 CORE TEMPLATES &amp; BATCH STYLE APPLIER
            </div>
            <div className="font-display text-sm font-bold">
              Standardize Framing, Font Family &amp; Caption Style Across Clips
            </div>
          </div>
          <button
            type="button"
            disabled={selectedIds.length === 0 || batchMut.isPending}
            onClick={async () => {
              const res = await batchMut.mutateAsync({
                clipIds: selectedIds,
                template,
                captionStyle,
                captionFont,
              });
              pushToast({
                title: `Applied "${template}" to ${res.updatedCount} clip(s)`,
                tone: "emerald",
              });
            }}
            className="h-8 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {batchMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>Apply to {selectedIds.length} Selected</span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {CORE_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTemplate(t.id)}
              className={`p-2.5 rounded-xs border text-left space-y-1 ${
                template === t.id
                  ? "border-[#E1392B] bg-[#E1392B]/10"
                  : "border-[#DCE2EC] dark:border-[#252C3B]"
              }`}
            >
              <div className="font-semibold">{t.name}</div>
              <div className="text-[10px] text-slate-500">{t.spec}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <select
            value={captionStyle}
            onChange={(e) => setCaptionStyle(e.target.value as CaptionStylePreset)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="kinetic-highlight">Kinetic Highlight</option>
            <option value="bold-clean">Bold Clean</option>
            <option value="minimal-lower">Minimal Lower</option>
            <option value="broadcast-lower">Broadcast Lower-Third</option>
            <option value="arcade-pop">Arcade Pop</option>
            <option value="comic-impact">Comic Impact</option>
          </select>
          <select
            value={captionFont}
            onChange={(e) => setCaptionFont(e.target.value as CaptionFontFamily)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="jakarta">Bricolage / Jakarta</option>
            <option value="oswald">Oswald Condensed</option>
            <option value="playfair">Playfair Editorial</option>
            <option value="mono">JetBrains Mono</option>
          </select>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Save preset name..."
              className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <button
              type="button"
              onClick={async () => {
                if (!presetName.trim()) return;
                await savePresetMut.mutateAsync({
                  name: presetName.trim(),
                  template,
                  captionStyle,
                  captionFont,
                  hookBannerPosition: "top",
                  watermarkHandle: "@clipstudio",
                  watermarkOpacity: 0.65,
                  endCardCta: "Follow for more",
                  targetLufs: -14,
                });
                setPresetName("");
                pushToast({ title: "Brand preset saved", tone: "emerald" });
              }}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] font-semibold"
            >
              Save Preset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {clips.map((c) => {
            const checked = selectedIds.includes(c.id);
            return (
              <label
                key={c.id}
                className="px-2.5 py-1 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                    )
                  }
                  className="accent-[#E1392B]"
                />
                <span className="truncate max-w-[180px]">{c.title}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Asset Alignment 30d MA Dip Injector + Presets */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="xl:col-span-8 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] text-[#10B981] font-semibold inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>ASSET ALIGNMENT · 30D MA DIP-TO-B-ROLL INJECTOR</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Detects segments below 30-day baseline ({ma30}/100) and injects aligned B-roll cues.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeClip && (
                <select
                  value={activeClip.id}
                  onChange={(e) => onSelectClip(e.target.value)}
                  className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] max-w-[200px]"
                >
                  {clips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
              {activeClip && (
                <button
                  type="button"
                  disabled={injectMut.isPending}
                  onClick={async () => {
                    const res = await injectMut.mutateAsync(activeClip.id);
                    pushToast({
                      title: `Aligned ${res.injectedCount} B-Roll Cue(s)`,
                      tone: "emerald",
                    });
                  }}
                  className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Auto-Align Dips</span>
                </button>
              )}
            </div>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={segments}>
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                <YAxis domain={[40, 100]} tick={{ fontSize: 10, fill: "#94A3B8" }} />
                <Tooltip />
                <ReferenceLine y={ma30} stroke="#E1392B" strokeDasharray="4 4" />
                <Bar dataKey="score" barSize={32} isAnimationActive={false}>
                  {segments.map((s) => (
                    <Cell key={s.id} fill={s.belowMa ? "#E1392B" : "#10B981"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-4 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5">
          <div className="font-mono text-[10px] text-slate-500 font-semibold">
            SAVED BRAND KIT PRESETS ({presets.length})
          </div>
          {presets.map((p) => (
            <div
              key={p.id}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] space-y-1"
            >
              <div className="font-bold">{p.name}</div>
              <div className="font-mono text-[10px] text-slate-500">
                {p.template} · {p.captionStyle} · {p.targetLufs} LUFS
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
