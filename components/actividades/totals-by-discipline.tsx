import { Bike, Footprints, Sigma, Waves } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";
import {
  PERIOD_LABELS,
  TOTALS_PERIODS,
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  type DisciplineTotals,
} from "@/lib/actividades/totales";
import type { AthleteTotalsResult } from "@/lib/actividades/cached-queries";
import type { DisciplineCode } from "@/lib/workouts/stringify";

import styles from "./totals-by-discipline.module.css";

/**
 * Totales del atleta por disciplina (4 semanas / año / siempre), sumados de sus
 * actividades (`lib/actividades/totales.ts`).
 *
 * Server Component puro: solo pinta. La lectura y la degradación viven en
 * `getAthleteTotalsForAthlete` (lib/actividades/cached-queries).
 *
 * Reglas de honestidad que respeta la vista:
 *   - Sin actividades → vacío explicado, jamás una rejilla de ceros.
 *   - Lectura fallida → se dice.
 *   - Métrica que ninguna actividad trae → "—" (lo pone `formatTotal*`).
 *   - «Siempre» lleva la fecha desde la que cuenta.
 */

/** `AAAA-MM-DD` → «3 de marzo de 2025». */
function fechaLarga(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const DISCIPLINE_ICON: Record<DisciplineCode, LucideIcon> = {
  natacion: Waves,
  ciclismo: Bike,
  carrera: Footprints,
};

export function TotalsByDiscipline({ result }: { result: AthleteTotalsResult }) {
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
        description="Cuando lleguen tus entrenos desde intervals.icu, aquí verás lo que llevas en cada disciplina."
      />
    );
  }

  const { totals } = result;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
        {/* `.disciplines` reparte las fichas en columnas a partir de 1024px
            — ver el porqué largo (con las cifras del fallo medido) en
            `totals-by-discipline.module.css`. Envuelve SOLO las fichas y no
            el párrafo de fuente/fecha: ese sigue a todo lo ancho, debajo. */}
        <div className={styles.disciplines}>
          {totals.disciplines.map((d) => (
            <DisciplineBlock key={d.discipline} data={d} />
          ))}
        </div>

        <p className="text-[11px] text-[color:var(--color-fg-subtle)]">
          «Siempre» cuenta desde el {fechaLarga(totals.desde)}.
        </p>
      </CardContent>
    </Card>
  );
}

function DisciplineBlock({ data }: { data: DisciplineTotals }) {
  const Icon = DISCIPLINE_ICON[data.discipline];
  const label = DISCIPLINE_META[data.discipline].label;
  const showElevation = disciplineShowsElevation(data.discipline);

  return (
    <section className="rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)]/40 p-3">
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[color:var(--color-fg)]">
        <Icon className="size-4 text-[color:var(--color-brand)]" aria-hidden />
        {label}
      </h3>

      <div className="grid grid-cols-3 gap-2">
        {TOTALS_PERIODS.map((period) => {
          const t = data[period];
          return (
            <div key={period} className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                {PERIOD_LABELS[period]}
              </span>
              <span className="text-sm font-semibold tabular-nums text-[color:var(--color-fg)]">
                {formatTotalDistance(t.distanceM)}
              </span>
              <span className="text-[11px] tabular-nums text-[color:var(--color-fg-muted)]">
                {formatTotalDuration(t.movingTimeS)}
              </span>
              <span className="text-[11px] tabular-nums text-[color:var(--color-fg-subtle)]">
                {`${formatTotalCount(t.count)} act.`}
                {showElevation && t.elevationGainM != null && (
                  <> · {formatTotalElevation(t.elevationGainM)}</>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
