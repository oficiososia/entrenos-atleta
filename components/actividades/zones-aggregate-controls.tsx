"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { inputClassName } from "@/components/ui/input";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import { cn } from "@/lib/utils";

export type SportFilterKey = "all" | "carrera" | "ciclismo" | "natacion";
export type MetricKey = "hr" | "power";
export type RangeKey = 7 | 30 | 90 | 9999;

export interface ZonesControlsState {
  range: RangeKey;
  metric: MetricKey;
  sport: SportFilterKey;
}

const RANGES: Array<{ key: RangeKey; label: string }> = [
  { key: 7, label: "7 días" },
  { key: 30, label: "30 días" },
  { key: 90, label: "90 días" },
  { key: 9999, label: "Todo" },
];

const METRICS: Array<{ key: MetricKey; label: string }> = [
  { key: "hr", label: "Pulso" },
  { key: "power", label: "Potencia" },
];

const SPORTS: Array<{ key: SportFilterKey; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "carrera", label: "Carrera" },
  { key: "ciclismo", label: "Bici" },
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

/**
 * Los tres filtros del tiempo en zonas. El periodo, que es el que más se toca,
 * es el selector segmentado común; la métrica y el deporte, dos desplegables
 * con la forma del campo del handoff, en UNA fila. Todo cambia la dirección:
 * lo que se ve lo calcula el servidor con la URL.
 *
 * 28-oct-2026: eran tres carriles segmentados iguales apilados (tres barras
 * grises antes del dato en el móvil).
 *
 * 2-nov-2026 (Amanecer): siempre apilados (el periodo arriba, los dos
 * desplegables debajo). La tarjeta de vidrio que los lleva ocupa media fila
 * en el iPad apaisado, y en una fila de tres no cabían las cuatro opciones.
 */
export function ZonesAggregateControls({ current }: { current: ZonesControlsState }) {
  const router = useRouter();
  const ir = (next: Partial<ZonesControlsState>) =>
    router.push(buildHref(next, current), { scroll: false });

  return (
    <div className="flex flex-col gap-2">
      <SelectorSegmentadoDeEnlaces
        etiqueta="Periodo"
        opciones={RANGES.map((x) => ({
          id: x.key,
          etiqueta: x.label,
          href: buildHref({ range: x.key }, current),
        }))}
        valor={current.range}
      />
      <div className="grid grid-cols-2 gap-2">
        <Desplegable
          etiqueta="Métrica"
          valor={current.metric}
          opciones={METRICS}
          onCambio={(v) => ir({ metric: v as MetricKey })}
        />
        <Desplegable
          etiqueta="Deporte"
          valor={current.sport}
          opciones={SPORTS}
          onCambio={(v) => ir({ sport: v as SportFilterKey })}
        />
      </div>
    </div>
  );
}

/** Un `<select>` nativo con la forma del campo y su propio chevron. */
function Desplegable({
  etiqueta,
  valor,
  opciones,
  onCambio,
}: {
  etiqueta: string;
  valor: string;
  opciones: Array<{ key: string; label: string }>;
  onCambio: (valor: string) => void;
}) {
  return (
    <span className="relative block">
      <select
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className={cn(inputClassName, "cursor-pointer appearance-none pr-10")}
      >
        {opciones.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
    </span>
  );
}
