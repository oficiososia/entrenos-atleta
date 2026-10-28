import Link from "next/link";
import { Activity } from "lucide-react";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";

import { getCurrentAthlete } from "@/lib/auth";
import { Page } from "@/components/layout/layouts";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { sportToDiscipline } from "@/lib/actividades/discipline";
import { SportIcon } from "@/components/icons/sport";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { ActivityCard, type ActivityForCard } from "@/components/actividades/activity-card";
import { RepairButton } from "@/components/actividades/repair-button";
import { TraerAhora } from "@/components/actividades/traer-ahora";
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

function formatGroupDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

type SportFilter = "all" | "run" | "ride" | "swim";

const SPORT_FILTERS: Array<{
  key: SportFilter;
  label: string;
  discipline: DisciplineCode | null;
  icon: ComponenteIcono | null;
}> = [
  { key: "all", label: "Todos", discipline: null, icon: null },
  { key: "run", label: "Carrera", discipline: "carrera", icon: iconoNexo("carrera") },
  { key: "ride", label: "Ciclismo", discipline: "ciclismo", icon: iconoNexo("ciclismo") },
  { key: "swim", label: "Natación", discipline: "natacion", icon: iconoNexo("natacion") },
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
    <Page>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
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

          <section className="mb-6">
            <h2 className="mb-3 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">
              PMC 90 días + proyección 60 días
            </h2>
            {/* EXTRA no pedido en los 5 fallos, mismo patrón que el nº5 de
                «Hoy» — se anota aparte en el informe. `PmcChart` ya se capa a
                sí mismo a 760px (`styles.grafica` en `pmc-chart.tsx`), pero
                esta `<Card>` cuelga suelta bajo `<Page>` sin `<Deck>` ni
                `<MainAside>`: sin este tope se estira a los 1336px del
                lienzo con el dibujo pegado a la izquierda y ~536px de tarjeta
                vacía a la derecha — el mismo «dos tercios vacíos» que el
                fallo 5 mide en la mini-PMC de Hoy, aquí en la PMC completa.
                El +40px compensa el `p-4 sm:p-5` de `CardContent` para que el
                DIBUJO siga llegando a sus 760px llenos y no se quede 40px
                corto por culpa del propio relleno de la tarjeta — mismo
                cálculo que ya usa `.partidoCurva` en `actividades.module.css`. */}
            <Card className="max-w-[calc(var(--layout-chart-max)+40px)]">
              <CardContent className="p-4 sm:p-5">
                {/* Con su estado: una previsión que no se pudo leer se dice
                    («Previsión no disponible»), no se dibuja vacía. */}
                <PmcYPrevision pmc={pmc} lesiones={lesiones} />
              </CardContent>
            </Card>
          </section>

          <section>
            <h2 className="mb-3 text-[length:var(--fs-5)] font-semibold text-[color:var(--color-fg)]">
              Actividades recientes
            </h2>

            {/* El `-mx-4 px-4` es el truco de siempre para que una tira que
                scrollea horizontalmente sangre hasta el borde de la pantalla en
                vez de cortarse en el margen: se sale 16px por cada lado y los
                devuelve como relleno interno, así la última ficha se ve asomar.

                El problema es que 16px era el relleno del lienzo cuando el
                lienzo SIEMPRE tenía 16px. Con `<Page>` son 16 en teléfono, 24 a
                partir de 640 y 32 a partir de 1024, así que a esos dos anchos
                la tira se salía menos de lo que el lienzo sangra y las fichas
                caían dentro del canalón, desalineadas respecto a todo lo demás
                de la página. Cada escalón devuelve ahora su propio número
                (mx-6 = 24, mx-8 = 32) y la tira vuelve a cuadrar.

                El `overflow-x-auto` se queda: de 640 para arriba las cinco
                fichas caben de sobra y no llega a disparar nunca —es peso
                muerto, pero inofensivo—, y por debajo es lo que hace que se
                pueda arrastrar la tira con el pulgar. */}
            <div
              className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="Filtrar por deporte"
            >
              {SPORT_FILTERS.map((f) => {
                const active = f.key === sportFilter;
                const count = sportCounts[f.key];
                return (
                  /* Píldoras de filtro — mismo espíritu que el ChipGroup de
                     /analitica (no "tochos" de botón), pero AQUÍ no vale el
                     truco del `::after` de `pair-modal.tsx`: esta fila es
                     `overflow-x-auto` para poder arrastrarla con el pulgar, y
                     el CSS del propio scroll lo impide — cuando un eje del
                     overflow no es `visible`, la spec obliga al OTRO eje
                     (aquí el vertical, que nunca se toca) a computarse como
                     `auto`, no `visible`. Medido: el `::after` sí crecía en
                     el CSSOM (48px/44px "efectivos") pero el contenedor lo
                     RECORTABA — `elementFromPoint` fallaba en el borde en
                     los tres anchos. Por eso aquí sí se sube la píldora de
                     verdad (opción a), como `<Button size="sm">`: `min-h-11`
                     hasta `lg:`, y en vez de `sm:min-h-[36px]` (el corte
                     viejo, antes del rediseño por anchos) pasa a
                     `lg:min-h-9` — 36px en escritorio, IGUAL que hoy; nada
                     cambia a partir de 1024px. */
                  <Link
                    key={f.key}
                    href={f.key === "all" ? "/actividades" : `/actividades?sport=${f.key}`}
                    scroll={false}
                    role="tab"
                    aria-selected={active}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 min-h-11 lg:min-h-9 text-sm font-medium",
                      "transition-colors duration-150",
                      active
                        ? "bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]"
                        : "bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
                    )}
                  >
                    {f.discipline && (
                      <SportIcon
                        discipline={f.discipline}
                        className="size-4"
                        aria-hidden
                      />
                    )}
                    <span>{f.label}</span>
                    <span
                      className={cn(
                        "text-xs",
                        active
                          ? "text-[color:var(--color-brand)]/70"
                          : "text-[color:var(--color-fg-subtle)]",
                      )}
                    >
                      ({count})
                    </span>
                  </Link>
                );
              })}
            </div>

            {grouped.length === 0 ? (
              activities.length === 0 ? (
                <EmptyState
                  icon={<Activity className="size-6" aria-hidden />}
                  title="Sin actividades todavía"
                  description="Conecta tu reloj con intervals.icu y tus entrenos aparecerán aquí."
                  action={
                    <Link
                      href="/integraciones"
                      className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
                    >
                      Conectar mi reloj
                    </Link>
                  }
                />
              ) : (
                <EmptyState
                  icon={(() => { const I = activeFilterMeta?.icon ?? Activity; return <I className="size-6" aria-hidden />; })()}
                  title="Sin actividades en este deporte"
                  description="Prueba con otro filtro."
                />
              )
            ) : (
              <ul className="flex flex-col gap-6">
                {grouped.map(([day, items]) => (
                  <li key={day} className="flex flex-col gap-2">
                    <h3 className="text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-fg-subtle)]">
                      {formatGroupDate(day)}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {items.map((a) => (
                        <li key={a.id}>
                          <ActivityCard
                            activity={a}
                            href={`/actividades/${a.id}`}
                          />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
    </Page>
  );
}
