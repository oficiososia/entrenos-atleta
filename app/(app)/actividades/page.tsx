import Link from "next/link";

import { getCurrentAthlete } from "@/lib/auth";
import { Page } from "@/components/layout/layouts";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { sportToDiscipline } from "@/lib/actividades/discipline";
import { SportIcon } from "@/components/icons/sport";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { ActivityCard, type ActivityForCard } from "@/components/actividades/activity-card";
import { RepairButton } from "@/components/actividades/repair-button";
import { TraerAhora } from "@/components/actividades/traer-ahora";
import { TirarParaRecargar } from "@/components/ui/tirar-para-recargar";
import { deriveIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { WeeklySummary } from "@/components/actividades/weekly-summary";
import { PmcYPrevision } from "@/components/actividades/pmc-y-prevision";
import type { PmcConPrevision } from "@/lib/actividades/metrics-sql";
import { leerPeriodosDeMiLesion } from "@/lib/lesiones/mi-lesion-queries";
import { createClient } from "@/lib/supabase/server";
import type { PeriodoDeLesion } from "@/lib/lesiones/para-el-atleta";
import {
  getActivitiesForAthlete,
  getPmcForecastForAthlete,
} from "@/lib/actividades/cached-queries";
import { Pantalla } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";

function groupByDay<T extends { start_date_local: string }>(items: T[]) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const day = item.start_date_local.slice(0, 10);
    const list = map.get(day) ?? [];
    list.push(item);
    map.set(day, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a));
}

/** «Jueves, 22 de octubre»: en caja normal, con la inicial en mayúscula. */
function formatGroupDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const texto = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type SportFilter = "all" | "run" | "ride" | "swim";

const SPORT_FILTERS: Array<{
  key: SportFilter;
  label: string;
  discipline: DisciplineCode | null;
}> = [
  { key: "all", label: "Todos", discipline: null },
  { key: "run", label: "Carrera", discipline: "carrera" },
  { key: "ride", label: "Ciclismo", discipline: "ciclismo" },
  { key: "swim", label: "Natación", discipline: "natacion" },
];

function parseSportFilter(value: string | undefined): SportFilter {
  if (value === "run" || value === "ride" || value === "swim" || value === "all") {
    return value;
  }
  return "all";
}

function filterBySport(
  activities: ActivityForCard[],
  filter: SportFilter,
): ActivityForCard[] {
  if (filter === "all") return activities;
  const target =
    filter === "run" ? "carrera" : filter === "ride" ? "ciclismo" : "natacion";
  return activities.filter((a) => sportToDiscipline(a.sport_type) === target);
}

function countByFilter(
  activities: ActivityForCard[],
): Record<SportFilter, number> {
  const counts: Record<SportFilter, number> = {
    all: activities.length,
    run: 0,
    ride: 0,
    swim: 0,
  };
  for (const a of activities) {
    const d = sportToDiscipline(a.sport_type);
    if (d === "carrera") counts.run++;
    else if (d === "ciclismo") counts.ride++;
    else if (d === "natacion") counts.swim++;
  }
  return counts;
}

/**
 * LO HECHO por el atleta, de cualquier fuente (intervals.icu, la viva, y el
 * histórico de TrainingPeaks, ya fundidas por `lib/actividades/leer.ts`): el
 * resumen de la semana, la PMC con su previsión y la lista por días.
 *
 * Las actividades llegan desde el reloj por intervals.icu (`/integraciones`);
 * esta pantalla no conecta nada, solo enseña lo que hay.
 */
export default async function ActividadesPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string }>;
}) {
  const params = await searchParams;
  const athlete = await getCurrentAthlete();
  const [activities, pmc, lesiones] =
    athlete
      ? await Promise.all([
          getActivitiesForAthlete(athlete.id),
          // 90 días A LA VISTA. El histórico arranca siempre
          // `PMC_ARRANQUE_DIAS` atrás (dentro de `getAthletePmcForecast`): el
          // CTL de hoy es el mismo que el de la pantalla Hoy y el de su
          // entrenador.
          getPmcForecastForAthlete(athlete.id, 90, 60),
          // Los tramos de su lesión: una banda sobre la PMC.
          createClient().then((supabase) => leerPeriodosDeMiLesion(supabase, new Date().toISOString().slice(0, 10))),
        ])
      : [
          [] as ActivityForCard[],
          { estado: "sin_ancla", historical: [], forecast: [] } satisfies PmcConPrevision,
          [] as PeriodoDeLesion[],
        ];

  const sportFilter = parseSportFilter(params.sport);
  const filteredActivities = filterBySport(activities, sportFilter);
  const grouped = groupByDay(filteredActivities);
  const sportCounts = countByFilter(activities);
  const activeFilterMeta = SPORT_FILTERS.find((f) => f.key === sportFilter);
  // La carga solo se enseña si hay algo que dibujar, o si NO se pudo leer (eso
  // se dice). Sin carga, ni título ni caja con «Sin datos» dentro.
  const hayCarga = pmc.estado === "error" || pmc.historical.length > 0;
  // Sin intervals.icu no hay de dónde traer: el vacío de abajo ya lleva a
  // Integraciones.
  const conIcu = deriveIntervalsIcuStatus(athlete?.intervals_icu_athlete_id).configured;

  return (
    /* `<Page>` sustituye al `max-w-3xl` de siempre. Esta pantalla tiene tres
     * clases de contenido y cada una responde distinto al ancho:
     *
     *  · El resumen de la semana: una tarjeta de cifras, con la medida de la
     *    PMC para que las dos se lean como una columna.
     *  · La curva PMC: SVG con `preserveAspectRatio="none"` y altura clavada.
     *    Es la ÚNICA gráfica de la app que al ensancharse no se escala sino que
     *    se ESTIRA (1,94× solo en horizontal a 1400px). Lleva su techo de 760px
     *    dentro del propio componente.
     *  · La lista de actividades: agrupada por día.
     */
    <Pantalla entrada="escalonada">
      <Page>
        {/* Tirar hacia abajo, arriba del todo, vuelve a pedir la lista (solo
            datos: lo del reloj lo trae «Traer ya»). Fijo: no ocupa sitio. */}
        <TirarParaRecargar />
        <EntradaEscalonada className="contents">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
              Actividades
            </h1>
            {/* Vuelve a pedir el emparejado con tus sesiones (la actividad llegó
                antes que la sesión, o se movió la sesión). Sin actividades no hay
                nada que emparejar. */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Lo entrenado, ya, sin esperar al cron de la mañana. */}
              {conIcu && <TraerAhora />}
              {activities.length > 0 && <RepairButton />}
            </div>
          </div>

          <div className="mb-6 max-w-[calc(var(--layout-chart-max)+40px)]">
            <WeeklySummary activities={activities} />
          </div>

          {hayCarga && (
            <section className="mb-6">
              <h2 className="mb-3 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">
                Carga
              </h2>
              {/* El +40px compensa el relleno de `CardContent`: el dibujo de la PMC
                  se capa a sí mismo a 760px (`pmc-chart.tsx`) y así llega lleno. */}
              <Card className="max-w-[calc(var(--layout-chart-max)+40px)]">
                <CardContent className="p-4 sm:p-5">
                  {/* Con su estado: una previsión que no se pudo leer se dice
                      («Previsión no disponible»), no se dibuja vacía. */}
                  <PmcYPrevision pmc={pmc} lesiones={lesiones} />
                </CardContent>
              </Card>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">
              Actividades recientes
            </h2>

            {/* Los filtros saltan de línea en vez de cortarse: con la tira que
                se arrastraba, en el móvil «Natación» quedaba fuera sin pista de
                que hubiera más. 44 px de alto hasta `lg:` y 36 en escritorio. */}
            {activities.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar por deporte">
                {SPORT_FILTERS.map((f) => {
                  const active = f.key === sportFilter;
                  const count = sportCounts[f.key];
                  return (
                    <Link
                      key={f.key}
                      href={f.key === "all" ? "/actividades" : `/actividades?sport=${f.key}`}
                      scroll={false}
                      role="tab"
                      aria-selected={active}
                      className={cn(
                        "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 min-h-11 lg:min-h-9 text-sm font-medium",
                        "pulsable",
                        active
                          ? "bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]"
                          : "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
                      )}
                    >
                      {f.discipline && (
                        <SportIcon discipline={f.discipline} className="size-4" aria-hidden />
                      )}
                      <span>{f.label}</span>
                      {/* En la elegida, la tinta de su fondo (antes iba en
                          `--color-brand`, el mismo color que el relleno: el
                          número de «Todos» no se veía). */}
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          active ? "opacity-70" : "text-[color:var(--color-fg-subtle)]",
                        )}
                      >
                        {count}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Vacíos en una línea, sin caja ni icono. */}
            {grouped.length === 0 ? (
              activities.length === 0 ? (
                <p className="text-sm text-[color:var(--color-fg-muted)]">
                  Sin actividades todavía.{" "}
                  <Link
                    href="/integraciones"
                    className="text-[color:var(--color-fg)] underline underline-offset-4"
                  >
                    Conectar mi reloj
                  </Link>
                </p>
              ) : (
                <p className="text-sm text-[color:var(--color-fg-muted)]">
                  Sin actividades de {activeFilterMeta?.label.toLowerCase() ?? "este deporte"}.
                </p>
              )
            ) : (
              <ul className="flex flex-col gap-6">
                {grouped.map(([day, items]) => (
                  <li key={day} className="flex flex-col gap-2">
                    <h3 className="text-[length:var(--fs-3)] font-semibold text-[color:var(--color-fg-muted)]">
                      {formatGroupDate(day)}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {items.map((a) => (
                        <li key={a.id}>
                          <ActivityCard activity={a} href={`/actividades/${a.id}`} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </EntradaEscalonada>
      </Page>
    </Pantalla>
  );
}
