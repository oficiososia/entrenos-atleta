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
        /* `gap-y-4` (no `gap-1.5` en ambos ejes): a 320px el grupo "Deporte"
           (4 píldoras) SÍ envuelve a dos líneas — ya lo hacía antes de este
           cambio. Con gap-1.5 (6px) de por medio y el `::after` de abajo
           creciendo 6px hacia arriba y hacia abajo, las dos líneas quedaban
           a 6+6=12px de solape justo donde el hueco medía 6. Medido con
           `elementFromPoint`: "Todos"/"Carrera" (línea 1) invadían a
           "Natación" (línea 2). El gap HORIZONTAL entre píldoras de la
           MISMA línea se queda en 6px (`gap-x-1.5`, cero cambio visual: el
           `::after` no crece a los lados, `inset-x-0`); solo el vertical
           entre líneas sube a 16px, y solo se nota cuando ya envolvía. */
        className="flex flex-wrap gap-x-1.5 gap-y-4"
        role="tablist"
        aria-label={label}
      >
        {options.map((o) => {
          const active = o.key === current;
          return (
            /* Estas píldoras miden 32px de alto — por debajo de los 44px de
               `--touch` — y NO se suben a 44 en sí: son píldoras de FILTRO,
               no botones de acción (`<Button size="sm">` sí crece a `h-11
               lg:h-8`, pero esa receta es para acciones; aquí "7d" pasaría a
               medir 44×39 y dejaría de leerse como píldora). Mismo remedio
               que `components/actividades/pair-modal.tsx` ("el precedente de la
               casa"): el área que responde al dedo crece con un `::after`
               absoluto, la píldora visual no se mueve un píxel a NINGÚN
               ancho (ni siquiera hace falta un corte `lg:`).
               Sin `border` (el estado activo usa `ring-1`, que es
               box-shadow y no consume caja), así que no hay que restar el
               pixel que sí se comía el borde de 1px en pair-modal: -6px de
               inset da 32+6+6 = 44 exactos. `inset-x-0` (no expande a los
               lados) a propósito — los grupos van en fila con solo 6px de
               hueco (`gap-1.5`) y crecer también en horizontal solapa la
               píldora vecina. Medido con `elementFromPoint` a 320/390/834:
               44px reales, sin solape entre píldoras contiguas ni entre
               líneas cuando "Deporte" pasa a dos renglones a 320px. */
            <Link
              key={String(o.key)}
              href={hrefFor(o.key)}
              scroll={false}
              role="tab"
              aria-selected={active}
              className={cn(
                "relative inline-flex h-8 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium",
                "transition-colors duration-150",
                "after:absolute after:-inset-y-[6px] after:inset-x-0 after:content-['']",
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
    /* Tres grupos apilados en el teléfono; en fila a partir de 1024px.
     *
     * El motivo es una medida concreta y bastante ridícula: en escritorio esta
     * pieza vive dentro de una tarjeta que ocupa el ancho del lienzo, y las
     * once fichas de aquí abajo sumadas no llegan a 300px. Apiladas dejaban
     * ~440px de tarjeta vacía a la derecha y tres renglones de alto para lo que
     * es, ni más ni menos, una barra de herramientas: periodo, métrica y
     * deporte. En fila ocupa un renglón, se lee de un vistazo y deja de haber
     * hueco muerto.
     *
     * A 640-1023 se quedan apiladas a propósito y no es pereza: ahí el lienzo
     * son 592-975px, y los tres grupos en fila (unos 580px de fichas más los
     * dos huecos) caben tan justos que el grupo «Deporte», que es el más ancho,
     * empieza a partirse en dos líneas y la fila deja de leerse como una fila.
     * Es la clase de sitio donde un tercer corte de eje resolvería el detalle
     * a cambio de un eje que ya nadie verifica entero; el contrato dice que no,
     * y aquí el precio de obedecerlo es bajo. */
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:gap-8">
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
