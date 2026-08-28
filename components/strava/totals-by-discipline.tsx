import { Bike, Footprints, Sigma, Waves } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DISCIPLINE_META } from "@/lib/strava/discipline";
import { formatDateShort, formatTimeShort } from "@/lib/strava/format";
import {
  PERIOD_LABELS,
  TOTALS_PERIODS,
  disciplineShowsElevation,
  formatTotalCount,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalElevation,
  type DisciplineTotals,
} from "@/lib/strava/stats";
import type { AthleteTotalsResult } from "@/lib/strava/cached-queries";
import type { DisciplineCode } from "@/lib/workouts/stringify";

import styles from "./totals-by-discipline.module.css";

/**
 * Totales del atleta por disciplina (4 semanas / año / siempre), tal y como los
 * calcula Strava en `GET /athletes/{id}/stats`.
 *
 * Server Component puro: solo pinta. Toda la lógica de datos, caché y
 * degradación vive en `getAthleteTotalsForAthlete` (lib/strava/cached-queries).
 *
 * Reglas de honestidad que respeta la vista:
 *   - Sin Strava conectado → no renderiza NADA (ni cabecera).
 *   - Sin datos utilizables → vacío explicado, jamás una rejilla de ceros.
 *   - Métrica que Strava no manda → "—" (lo pone `formatTotal*`).
 *   - Si los datos vienen de la última foto guardada, se dice y se fecha.
 */

const DISCIPLINE_ICON: Record<DisciplineCode, LucideIcon> = {
  natacion: Waves,
  ciclismo: Bike,
  carrera: Footprints,
};

export function TotalsByDiscipline({ result }: { result: AthleteTotalsResult }) {
  if (result.state === "disconnected") return null;

  if (result.state === "unavailable") {
    return (
      <EmptyState
        icon={<Sigma className="size-6" aria-hidden />}
        title="Totales no disponibles"
        description="Strava no nos ha devuelto tus totales ahora mismo. Vuelve en unos minutos o sincroniza desde la página de Strava."
      />
    );
  }

  const { totals, source, asOf } = result;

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
          {source === "strava" ? (
            <>
              Totales que calcula Strava
              {asOf && <> · leídos el {formatDateShort(asOf)} a las {formatTimeShort(asOf)}</>}
              .
            </>
          ) : (
            <>
              Strava no responde ahora mismo: esta es la última foto guardada
              {asOf && <> ({formatDateShort(asOf)})</>}.
            </>
          )}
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
                {t.count == null ? "—" : `${formatTotalCount(t.count)} act.`}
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
