import { GitMerge, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { DataMode } from "../../../shared/types";
import { useAttributionSankeyQuery } from "../../api/experiments";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

interface PositionedNode {
  id: string;
  column: 0 | 1 | 2 | 3;
  label: string;
  sublabel: string;
  events: number;
  revenueUsd: number;
  isSimulated: boolean;
  x: number;
  y: number;
  height: number;
  color: string;
}

const COL_COLORS = ["#E1392B", "#2563EB", "#F59E0B", "#10B981"];

export function AttributionSankeySubView({
  mode,
  days,
}: {
  mode: DataMode;
  days: number;
}) {
  const { data, isLoading } = useAttributionSankeyQuery(mode, days);
  const [metric, setMetric] = useState<"revenue" | "events">("revenue");
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const layout = useMemo(() => {
    const svgW = 980;
    const svgH = 380;
    const topPad = 36;
    const usableH = svgH - topPad - 24;
    const nodeW = 14;
    const colX: [number, number, number, number] = [148, 395, 642, 875];
    if (!data || data.nodes.length === 0) {
      return { svgW, svgH, nodeW, colX, nodes: [] as PositionedNode[], links: [] as Array<{
        id: string;
        sourceId: string;
        targetId: string;
        path: string;
        strokeWidth: number;
        color: string;
        events: number;
        revenueUsd: number;
        sourceLabel: string;
        targetLabel: string;
      }> };
    }

    const valOf = (rev: number, ev: number) =>
      metric === "revenue" ? Math.max(1, rev || ev * 0.5) : Math.max(1, ev);

    const nodes: PositionedNode[] = [];
    for (const col of [0, 1, 2, 3] as const) {
      const colNodes = data.nodes.filter((n) => n.column === col).slice(0, 7);
      if (colNodes.length === 0) continue;
      const gap = 12;
      const avail = Math.max(80, usableH - gap * (colNodes.length - 1));
      const total = colNodes.reduce((s, n) => s + valOf(n.revenueUsd, n.events), 0) || 1;
      const heights = colNodes.map((n) => Math.max(20, (valOf(n.revenueUsd, n.events) / total) * avail));
      const sumH = heights.reduce((s, h) => s + h, 0);
      const scale = sumH > avail ? avail / sumH : 1;
      let y = topPad + Math.max(0, (avail - sumH * scale) / 2);

      colNodes.forEach((n, idx) => {
        const h = Math.max(18, heights[idx] * scale);
        nodes.push({
          ...n,
          x: colX[col],
          y,
          height: h,
          color: COL_COLORS[col],
        });
        y += h + gap;
      });
    }

    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const outOff = new Map(nodes.map((n) => [n.id, n.y]));
    const inOff = new Map(nodes.map((n) => [n.id, n.y]));

    const links = data.links
      .map((lnk) => {
        const src = nodeById.get(lnk.sourceId);
        const tgt = nodeById.get(lnk.targetId);
        if (!src || !tgt) return null;
        const v = valOf(lnk.revenueUsd, lnk.events);
        const srcTotal = valOf(src.revenueUsd, src.events);
        const tgtTotal = valOf(tgt.revenueUsd, tgt.events);
        const sH = Math.max(3, (v / Math.max(1, srcTotal)) * src.height);
        const tH = Math.max(3, (v / Math.max(1, tgtTotal)) * tgt.height);
        const sy = (outOff.get(src.id) ?? src.y) + sH / 2;
        const ty = (inOff.get(tgt.id) ?? tgt.y) + tH / 2;
        outOff.set(src.id, (outOff.get(src.id) ?? src.y) + sH);
        inOff.set(tgt.id, (inOff.get(tgt.id) ?? tgt.y) + tH);
        const mx = (src.x + nodeW + tgt.x) / 2;
        return {
          id: lnk.id,
          sourceId: lnk.sourceId,
          targetId: lnk.targetId,
          path: `M ${src.x + nodeW} ${sy} C ${mx} ${sy}, ${mx} ${ty}, ${tgt.x} ${ty}`,
          strokeWidth: Math.max(2.5, Math.min(sH, tH) * 0.85),
          color: tgt.color,
          events: lnk.events,
          revenueUsd: lnk.revenueUsd,
          sourceLabel: src.label,
          targetLabel: tgt.label,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return { svgW, svgH, nodeW, colX, nodes, links };
  }, [data, metric]);

  const activeLink = layout.links.find((l) => l.id === hoveredLinkId);
  const activeNode = layout.nodes.find((n) => n.id === hoveredNodeId);

  if (isLoading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
        <span>Aggregating SQLite attribution_events...</span>
      </div>
    );
  }

  return (
    <div className="p-5 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">TOTAL EVENTS ({days}D)</div>
          <div className="font-mono text-lg font-bold tabular-nums">{data?.summary.totalEvents ?? 0}</div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">CLICKS &amp; OPT-INS</div>
          <div className="font-mono text-lg font-bold tabular-nums">
            {data?.summary.totalClicks ?? 0} / {data?.summary.totalOptins ?? 0}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">EVERGREEN RECURRING</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#10B981]">
            ${(data?.summary.recurringRevenueUsd ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">CPA &amp; BOUNTIES</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#F59E0B]">
            ${(data?.summary.cpaAndBountyUsd ?? 0).toFixed(2)}
          </div>
        </div>
      </div>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="4-Stage SQLite Attribution Sankey (Source → /go & /lp → Opt-In/Click → Revenue)"
          detail={
            activeLink
              ? `${activeLink.sourceLabel} → ${activeLink.targetLabel} · $${activeLink.revenueUsd.toFixed(2)} (${activeLink.events} events)`
              : activeNode
                ? `${activeNode.label} · ${activeNode.sublabel}`
                : "Hover any node or ribbon to inspect exact SQLite flow"
          }
          rightSlot={
            <div className="inline-flex p-0.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs">
              {(["revenue", "events"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetric(m)}
                  className={`px-2.5 py-1 rounded-xs font-mono text-[11px] ${
                    metric === m ? "bg-[#E1392B] text-white" : "text-slate-500"
                  }`}
                >
                  {m === "revenue" ? "USD ($)" : "Events"}
                </button>
              ))}
            </div>
          }
        />

        {layout.nodes.length === 0 ? (
          <div className="py-12 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center space-y-2 text-xs text-slate-500">
            <GitMerge className="w-6 h-6 mx-auto text-[#E1392B]" />
            <div>
              No real attribution events in the last {days} days (Live mode shows zero fabricated numbers). Visit `/go/:slug`, submit `/lp/:slug`, or record a conversion to trace real flows.
            </div>
          </div>
        ) : (
          <div className="w-full overflow-x-auto rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#0E1117] p-3">
            <svg viewBox={`0 0 ${layout.svgW} ${layout.svgH}`} className="w-full min-w-[760px] h-auto select-none">
              {["1. Source / Clip", "2. /go & /lp Bridge", "3. Capture / Intent", "4. Revenue Event"].map((h, i) => (
                <text
                  key={h}
                  x={layout.colX[i] + (i === 0 ? layout.nodeW : 0)}
                  y={18}
                  textAnchor={i === 0 ? "end" : i === 3 ? "start" : "middle"}
                  className="fill-slate-400 font-mono text-[11px] font-semibold"
                >
                  {h}
                </text>
              ))}

              {layout.links.map((l) => {
                const hi =
                  (!hoveredLinkId && !hoveredNodeId) ||
                  hoveredLinkId === l.id ||
                  l.sourceId === hoveredNodeId ||
                  l.targetId === hoveredNodeId;
                return (
                  <path
                    key={l.id}
                    d={l.path}
                    fill="none"
                    stroke={l.color}
                    strokeWidth={l.strokeWidth}
                    strokeOpacity={hi ? (hoveredLinkId === l.id ? 0.8 : 0.4) : 0.08}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => { setHoveredLinkId(l.id); setHoveredNodeId(null); }}
                    onMouseLeave={() => setHoveredLinkId(null)}
                  />
                );
              })}

              {layout.nodes.map((n) => (
                <g
                  key={n.id}
                  className="cursor-pointer"
                  onMouseEnter={() => { setHoveredNodeId(n.id); setHoveredLinkId(null); }}
                  onMouseLeave={() => setHoveredNodeId(null)}
                >
                  <rect x={n.x} y={n.y} width={layout.nodeW} height={n.height} rx={2} fill={n.color} />
                  <text
                    x={n.column === 0 ? n.x - 6 : n.column === 3 ? n.x + layout.nodeW + 6 : n.x + layout.nodeW + 6}
                    y={n.y + n.height / 2 - 2}
                    textAnchor={n.column === 0 ? "end" : "start"}
                    className="fill-slate-100 font-sans text-[11px] font-semibold"
                  >
                    {n.label}
                  </text>
                  <text
                    x={n.column === 0 ? n.x - 6 : n.x + layout.nodeW + 6}
                    y={n.y + n.height / 2 + 11}
                    textAnchor={n.column === 0 ? "end" : "start"}
                    className="fill-slate-400 font-mono text-[9px]"
                  >
                    {n.sublabel}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </section>
    </div>
  );
}
