import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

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
 * Los tres filtros del tiempo en zonas —periodo, pulso o potencia, deporte—
 * como tres carriles del selector común (`SelectorSegmentadoDeEnlaces`), sin
 * rótulos: las opciones se entienden solas. Apilados en el móvil y en fila
 * desde 1024. Son enlaces: lo que se ve lo calcula el servidor con la URL.
 *
 * 26-oct-2026: antes eran tres grupos de píldoras con su rótulo dentro de una
 * tarjeta, media pantalla de móvil antes del dato.
 */
export function ZonesAggregateControls({ current }: { current: ZonesControlsState }) {
  const opciones = <T extends string | number>(
    xs: Array<{ key: T; label: string }>,
    href: (k: T) => string,
  ) => xs.map((x) => ({ id: x.key, etiqueta: x.label, href: href(x.key) }));
  return (
    <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[1.4fr_1fr_1.4fr] lg:gap-3">
      <SelectorSegmentadoDeEnlaces
        etiqueta="Periodo"
        opciones={opciones(RANGES, (k) => buildHref({ range: k }, current))}
        valor={current.range}
      />
      <SelectorSegmentadoDeEnlaces
        etiqueta="Métrica"
        opciones={opciones(METRICS, (k) => buildHref({ metric: k }, current))}
        valor={current.metric}
      />
      <SelectorSegmentadoDeEnlaces
        etiqueta="Deporte"
        opciones={opciones(SPORTS, (k) => buildHref({ sport: k }, current))}
        valor={current.sport}
      />
    </div>
  );
}
