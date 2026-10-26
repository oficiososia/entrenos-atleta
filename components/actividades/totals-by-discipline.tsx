"use client";

import { useState } from "react";
import { Sigma } from "lucide-react";

import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";
import {
  PERIOD_LABELS,
  TOTALS_PERIODS,
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  type TotalsPeriod,
} from "@/lib/actividades/totales";
import type { AthleteTotalsResult } from "@/lib/actividades/cached-queries";
import { cn } from "@/lib/utils";

/**
 * Los totales del atleta por deporte: UN periodo a la vista (4 semanas · Este
 * año · Siempre) y una tabla con una fila por deporte —la distancia grande, el
 * tiempo y las sesiones debajo— y el total de tiempo y sesiones al pie.
 *
 * 26-oct-2026: antes eran tres tarjetas dentro de una tarjeta con las tres
 * columnas de periodo a la vez; con el histórico corto las tres repetían los
 * mismos números, y en el móvil era una pared de cifras. Lo usa la página de
 * Analítica (`TotalsSection`).
 */

function fechaLarga(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const sesiones = (n: number) => `${formatTotalCount(n)} ${n === 1 ? "sesión" : "sesiones"}`;

export function TotalsByDiscipline({ result }: { result: AthleteTotalsResult }) {
  const [periodo, setPeriodo] = useState<TotalsPeriod>("recent");

  if (result.state === "unavailable") {
    return (
      <EmptyState
        icon={<Sigma className="size-6" aria-hidden />}
        title="Totales no disponibles"
        description="No hemos podido leer tus actividades ahora mismo. Vuelve a intentarlo en unos minutos."
      />
    );
  }

  if (result.state === "empty") {
    return (
      <EmptyState
        icon={<Sigma className="size-6" aria-hidden />}
        title="Sin actividades todavía"
        description="Cuando lleguen tus entrenos desde intervals.icu, aquí verás lo que llevas en cada deporte."
      />
    );
  }

  const { totals } = result;
  const filas = totals.disciplines.map((d) => ({ d, t: d[periodo] }));
  const tiempo = filas.reduce((s, f) => s + (f.t.movingTimeS ?? 0), 0);
  const numero = filas.reduce((s, f) => s + f.t.count, 0);

  return (
    <div className="flex flex-col gap-3 lg:max-w-[calc((100%-16px)*2/3)]">
      <SelectorSegmentado
        etiqueta="Periodo"
        idPanel="totales"
        opciones={TOTALS_PERIODS.map((p) => ({ id: p, etiqueta: PERIOD_LABELS[p] }))}
        valor={periodo}
        onCambio={setPeriodo}
      />

      <div
        key={periodo}
        id={`totales-${periodo}`}
        role="tabpanel"
        aria-labelledby={`totales-tab-${periodo}`}
        className="aparecer overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
      >
        <ul className="[&>*+*]:border-t [&>*+*]:border-[color:var(--color-border-subtle)]">
          {filas.map(({ d, t }) => (
            <li key={d.discipline} className="flex min-h-14 items-center gap-3 px-4 py-3">
              <SportIcon
                discipline={d.discipline}
                className={cn("size-[18px] shrink-0", SPORT_COLOR[d.discipline])}
                aria-hidden
              />
              <span className="min-w-0 flex-1 text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">
                {DISCIPLINE_META[d.discipline].label}
              </span>
              <span className="flex flex-col items-end">
                <span className="text-[length:var(--fs-5)] font-semibold tabular-nums text-[color:var(--color-fg)]">
                  {formatTotalDistance(t.distanceM)}
                </span>
                <span className="text-[length:var(--fs-2)] tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatTotalDuration(t.movingTimeS)} · {sesiones(t.count)}
                  {disciplineShowsElevation(d.discipline) && t.elevationGainM != null && t.elevationGainM > 0
                    ? ` · ${formatTotalElevation(t.elevationGainM)} +`
                    : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between gap-3 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] px-4 py-2.5">
          <span className="text-[length:var(--fs-2)] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-fg-subtle)]">
            Total
          </span>
          <span className="text-[length:var(--fs-3)] font-medium tabular-nums text-[color:var(--color-fg)]">
            {formatTotalDuration(tiempo)} · {sesiones(numero)}
          </span>
        </div>
      </div>

      {periodo === "all" && (
        <p className="px-1 text-xs text-[color:var(--color-fg-subtle)]">Desde el {fechaLarga(totals.desde)}.</p>
      )}
    </div>
  );
}
