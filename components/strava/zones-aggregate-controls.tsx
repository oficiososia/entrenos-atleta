import Link from "next/link";

import { cn } from "@/lib/utils";

export type SportFilterKey = "all" | "carrera" | "ciclismo" | "natacion";
export type MetricKey = "hr" | "power" | "pace";
export type RangeKey = 7 | 30 | 90 | 9999;

export interface ZonesControlsState {
  range: RangeKey;
  metric: MetricKey;
  sport: SportFilterKey;
}

const RANGES: Array<{ key: RangeKey; label: string }> = [
  { key: 7, label: "7d" },
  { key: 30, label: "30d" },
  { key: 90, label: "90d" },
  { key: 9999, label: "Todo" },
];

const METRICS: Array<{ key: MetricKey; label: string }> = [
  { key: "hr", label: "FC" },
  { key: "power", label: "Potencia" },
  { key: "pace", label: "Ritmo" },
];

const SPORTS: Array<{ key: SportFilterKey; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "carrera", label: "Carrera" },
  { key: "ciclismo", label: "Ciclismo" },
  { key: "natacion", label: "Natación" },
];

function buildHref(next: Partial<ZonesControlsState>, current: ZonesControlsState): string {
  const merged: ZonesControlsState = { ...current, ...next };
  const params = new URLSearchParams();
  params.set("range", String(merged.range));
  params.set("metric", merged.metric);
  params.set("sport", merged.sport);
  return `/analitica?${params.toString()}`;
}

function ChipGroup<T extends string | number>({
  label,
  options,
  current,
  hrefFor,
}: {
  label: string;
  options: Array<{ key: T; label: string }>;
  current: T;
  hrefFor: (key: T) => string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        {label}
      </span>
      <div
        className="flex flex-wrap gap-1.5"
        role="tablist"
        aria-label={label}
      >
        {options.map((o) => {
          const active = o.key === current;
          return (
            <Link
              key={String(o.key)}
              href={hrefFor(o.key)}
              scroll={false}
              role="tab"
              aria-selected={active}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium",
                "transition-colors duration-150",
                active
                  ? "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)] ring-1 ring-[color:var(--color-brand)]/30"
                  : "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
              )}
            >
              {o.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function ZonesAggregateControls({ current }: { current: ZonesControlsState }) {
  return (
    <div className="flex flex-col gap-3">
      <ChipGroup
        label="Periodo"
        options={RANGES}
        current={current.range}
        hrefFor={(k) => buildHref({ range: k }, current)}
      />
      <ChipGroup
        label="Métrica"
        options={METRICS}
        current={current.metric}
        hrefFor={(k) => buildHref({ metric: k }, current)}
      />
      <ChipGroup
        label="Deporte"
        options={SPORTS}
        current={current.sport}
        hrefFor={(k) => buildHref({ sport: k }, current)}
      />
    </div>
  );
}
