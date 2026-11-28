import type { ReactNode } from "react";

interface StudioPageHeaderProps {
  section: string;
  title: string;
  subtitle: string;
  metaItems?: Array<{ label: string; emphasis?: "crimson" | "emerald" | "default" }>;
  actions?: ReactNode;
}

export function StudioPageHeader({
  section,
  title,
  subtitle,
  metaItems = [],
  actions,
}: StudioPageHeaderProps) {
  return (
    <div className="px-5 py-3.5 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{section}</span>
          {metaItems.map((item, idx) => (
            <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span
                className={`font-mono tabular-nums ${
                  item.emphasis === "crimson"
                    ? "text-[#E1392B] font-semibold"
                    : item.emphasis === "emerald"
                      ? "text-[#10B981] font-semibold"
                      : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {item.label}
              </span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-[#0B1120] dark:text-[#F8FAFC]">
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-2xl">
            {subtitle}
          </p>
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface StudioKpiItem {
  id: string;
  label: string;
  value: string;
  subtext: string;
  tone?: "default" | "emerald" | "crimson" | "amber";
}

export function StudioKpiStrip({ items }: { items: StudioKpiItem[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#EEF1F6] dark:bg-[#080A0F] divide-y sm:divide-y-0 sm:divide-x divide-[#D6DDE8] dark:divide-[#1C222F]">
      {items.map((item) => {
        const valueClass =
          item.tone === "emerald"
            ? "text-emerald-700 dark:text-[#10B981]"
            : item.tone === "crimson"
              ? "text-[#C8281D] dark:text-[#E1392B]"
              : item.tone === "amber"
                ? "text-amber-700 dark:text-[#F59E0B]"
                : "text-[#0B1120] dark:text-[#F8FAFC]";

        return (
          <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate">
                {item.label}
              </div>
              <div className={`mt-0.5 font-mono text-xl font-bold tabular-nums ${valueClass}`}>
                {item.value}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {item.subtext}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StudioSubNavBar<T extends string>({
  value,
  onChange,
  tabs,
  rightSlot,
}: {
  value: T;
  onChange: (next: T) => void;
  tabs: Array<{ id: T; label: string; count?: number }>;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="px-5 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#E8ECF3] dark:bg-[#080A0F] flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Workspace sections">
        {tabs.map((tab) => {
          const active = value === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative h-10 px-3 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? "text-[#0B1120] dark:text-[#F8FAFC] bg-white/80 dark:bg-[#151922]"
                  : "text-slate-600 dark:text-slate-400 hover:text-[#0B1120] dark:hover:text-slate-100"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? "text-[#E1392B] font-bold" : "text-slate-500"
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {active && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#E1392B]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-2 py-1.5 shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function StudioSectionHeader({
  zone,
  title,
  detail,
  rightSlot,
}: {
  zone: "action" | "telemetry";
  title: string;
  detail?: string;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#DCE2EC] dark:border-[#252C3B]">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span
            className={
              zone === "action"
                ? "text-[#E1392B] font-semibold"
                : "text-sky-600 dark:text-sky-400 font-semibold"
            }
          >
            {zone === "action" ? "Control Deck" : "Telemetry"}
          </span>
          {detail && (
            <>
              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">{detail}</span>
            </>
          )}
        </div>
        <h3 className="font-display text-[15px] font-bold tracking-tight text-[#0B1120] dark:text-[#F8FAFC] mt-0.5">
          {title}
        </h3>
      </div>
      {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}
