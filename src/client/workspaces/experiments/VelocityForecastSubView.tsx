import { Loader2, TrendingDown, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DataMode } from "../../../shared/types";
import { useVelocityForecastQuery } from "../../api/experiments";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function VelocityForecastSubView({
  mode,
  days,
}: {
  mode: DataMode;
  days: number;
}) {
  const { setDataMode } = useUiStore();
  const { data, isLoading } = useVelocityForecastQuery(mode, days);

  if (isLoading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
        <span>Computing 30-day Moving Average velocity...</span>
      </div>
    );
  }

  const summary = data?.summary;
  const dailySeries = data?.dailySeries || [];
  const forecast90d = data?.forecast90d || [];

  return (
    <div className="p-5 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">WINDOW REVENUE ({days}D)</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#10B981]">
            ${(summary?.windowRevenueUsd ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">30D MA DAILY RUN RATE</div>
          <div className="font-mono text-lg font-bold tabular-nums">
            ${(summary?.latestMa30RevenueUsd ?? 0).toFixed(2)}/d
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">7D VS 30D MA VELOCITY</div>
          <div className="font-mono text-lg font-bold tabular-nums inline-flex items-center gap-1.5">
            {(summary?.velocityDeltaPct ?? 0) >= 0 ? (
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#E1392B]" />
            )}
            <span>
              {(summary?.velocityDeltaPct ?? 0) >= 0 ? "+" : ""}
              {summary?.velocityDeltaPct ?? 0}% ({summary?.momentumStatus || "On Pace"})
            </span>
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">EVERGREEN LTV SHARE</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#10B981]">
            {summary?.evergreenSharePct ?? 0}%
          </div>
        </div>
      </div>

      {/* 30d MA Growth Velocity Chart */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="30-Day Moving Average (30d MA) Growth Velocity"
          detail={summary?.signalDiagnosis || "Computed directly from SQLite attribution_events"}
        />

        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart data={dailySeries} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#252C3B" strokeOpacity={0.35} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94A3B8" }} />
              <YAxis
                yAxisId="rev"
                tickFormatter={(v) => `$${v}`}
                tick={{ fontSize: 10, fill: "#10B981" }}
                width={52}
              />
              <YAxis
                yAxisId="clicks"
                orientation="right"
                tick={{ fontSize: 10, fill: "#38BDF8" }}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0E1117",
                  border: "1px solid #252C3B",
                  borderRadius: "2px",
                  fontSize: "11px",
                  color: "#F8FAFC",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar yAxisId="rev" dataKey="dailyRevenueUsd" name="Daily Revenue ($)" fill="#334155" />
              <Line
                yAxisId="rev"
                type="monotone"
                dataKey="ma30RevenueUsd"
                name="30d MA Revenue ($/day)"
                stroke="#10B981"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                yAxisId="clicks"
                type="monotone"
                dataKey="clicks"
                name="Daily /go Clicks"
                stroke="#38BDF8"
                strokeWidth={1.6}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 90-Day Forecast: Evergreen Compounding vs Quick-Trend CPA */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="90-Day Forecast · Compounding Evergreen Recurring LTV vs Quick-Trend CPA"
          detail={
            mode === "forecast"
              ? `Projected 90d Evergreen $${(summary?.projected90dEvergreenUsd ?? 0).toFixed(2)} vs Quick-Trend $${(summary?.projected90dQuickTrendUsd ?? 0).toFixed(2)}`
              : "Live mode strictly displays recorded SQLite telemetry with zero simulated forecast curves."
          }
          rightSlot={
            mode === "live" ? (
              <button
                type="button"
                onClick={() => setDataMode("forecast")}
                className="h-7 px-3 rounded-xs bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40 font-mono text-[11px] font-semibold"
              >
                Switch to Forecast Simulation
              </button>
            ) : undefined
          }
        />

        {mode === "live" || forecast90d.length === 0 ? (
          <div className="py-8 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center text-xs text-slate-500">
            90-day projections are reserved for <span className="font-mono font-semibold">Forecast Simulation</span> mode so live telemetry remains 100% pure SQLite ground truth.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={forecast90d} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#252C3B" strokeOpacity={0.35} />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 10, fill: "#94A3B8" }} width={58} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0E1117",
                    border: "1px solid #252C3B",
                    borderRadius: "2px",
                    fontSize: "11px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Area
                  type="monotone"
                  dataKey="evergreenCumulativeUsd"
                  stackId="1"
                  name="Evergreen Recurring / LTV ($)"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.35}
                />
                <Area
                  type="monotone"
                  dataKey="quickTrendCumulativeUsd"
                  stackId="1"
                  name="Quick-Trend CPA & Bounties ($)"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.28}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
