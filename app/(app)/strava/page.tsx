import Link from "next/link";
import {
  Zap,
  RefreshCcw,
  Webhook,
  Unplug,
  CheckCircle2,
  AlertCircle,
  Footprints,
  Bike,
  Waves,
  type LucideIcon,
} from "lucide-react";

import { getCurrentAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Deck, Page } from "@/components/layout/layouts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { cn } from "@/lib/utils";
import { sportToDiscipline } from "@/lib/strava/discipline";
import { SportIcon } from "@/components/icons/sport";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { ActivityCard, type ActivityForCard } from "@/components/strava/activity-card";
import { RepairButton } from "@/components/strava/repair-button";
import { ResyncStreamsButton } from "@/components/strava/resync-streams-button";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import { AthleteStatsHeader } from "@/components/strava/athlete-stats-header";
import { PmcYPrevision } from "@/components/strava/pmc-y-prevision";
import type { PmcConPrevision } from "@/lib/strava/metrics-sql";
import {
  getActivitiesForAthlete,
  getAthleteStatsForAthlete,
  getPmcForecastForAthlete,
} from "@/lib/strava/cached-queries";

interface StatusRow {
  connected: boolean;
  strava_athlete_id: number | null;
  connected_at: string | null;
  scope: string | null;
}

/**
 * `null` = la consulta FALLÓ. No se puede traducir en «no conectado»: le
 * pondría el botón de conectar a quien ya lo está, y conectar otra vez no
 * arregla un timeout.
 */
async function getStatus(): Promise<StatusRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("strava_status");
  if (error) {
    console.error("[strava.page] strava_status", error);
    return null;
  }
  const row = (data ?? [])[0] as StatusRow | undefined;
  return (
    row ?? { connected: false, strava_athlete_id: null, connected_at: null, scope: null }
  );
}

const ERROR_MESSAGES: Record<string, string> = {
  missing_params: "Faltaron parametros en la respuesta de Strava.",
  bad_state: "El estado de seguridad no coincide. Vuelve a intentarlo.",
  exchange_failed: "No se pudo intercambiar el codigo con Strava.",
  save_failed: "No se pudo guardar la conexion. Intentalo de nuevo.",
  access_denied: "Cancelaste la autorizacion en Strava.",
};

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
  icon: LucideIcon | null;
}> = [
  { key: "all", label: "Todos", discipline: null, icon: null },
  { key: "run", label: "Carrera", discipline: "carrera", icon: Footprints },
  { key: "ride", label: "Ciclismo", discipline: "ciclismo", icon: Bike },
  { key: "swim", label: "Natación", discipline: "natacion", icon: Waves },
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

export default async function StravaPage({
  searchParams,
}: {
  searchParams: Promise<{
    connected?: string;
    error?: string;
    synced?: string;
    sport?: string;
  }>;
}) {
  const params = await searchParams;
  const status = await getStatus();
  if (!status) {
    return (
      <Page>
        <h1 className="mb-6 text-2xl font-semibold text-[color:var(--color-fg)]">
          Strava
        </h1>
        <LecturaFallida titulo="No hemos podido comprobar tu conexión con Strava" />
      </Page>
    );
  }
  // El athlete se lee FUERA del scope cacheado (los helpers `'use cache'`
  // no pueden invocar `cookies()` indirectamente vía `createClient` SSR).
  // Pasamos `athlete.id` como argumento → forma parte de la cache key.
  // Las actividades se piden SIEMPRE, esté o no conectado Strava: llegan de
  // cualquier fuente (Strava o intervals.icu, `lib/actividades`), y un atleta
  // sin Strava que entrena con su Garmin vía intervals.icu tiene que verlas
  // igual. Los totales de la cuenta, en cambio, son de Strava.
  const athlete = await getCurrentAthlete();
  const [activities, stats, pmc] =
    athlete
      ? await Promise.all([
          getActivitiesForAthlete(athlete.id),
          status.connected ? getAthleteStatsForAthlete(athlete.id) : Promise.resolve(null),
          // 90 días A LA VISTA. El histórico arranca siempre
          // `PMC_ARRANQUE_DIAS` atrás (dentro de `getAthletePmcForecast`): el
          // CTL de hoy es el mismo que el de la pantalla Hoy y el de su
          // entrenador.
          getPmcForecastForAthlete(athlete.id, 90, 60),
        ])
      : [
          [] as ActivityForCard[],
          null,
          { estado: "sin_ancla", historical: [], forecast: [] } satisfies PmcConPrevision,
        ];

  const sportFilter = parseSportFilter(params.sport);
  const filteredActivities = filterBySport(activities, sportFilter);
  const grouped = groupByDay(filteredActivities);
  const sportCounts = countByFilter(activities);
  const activeFilterMeta = SPORT_FILTERS.find((f) => f.key === sportFilter);
  const errorMsg = params.error
    ? (ERROR_MESSAGES[params.error] ?? `Error: ${params.error}`)
    : null;

  return (
    /* `<Page>` sustituye al `max-w-3xl` de siempre. Esta pantalla tiene tres
     * clases de contenido y cada una responde distinto al ancho:
     *
     *  · Tarjetas-resumen (totales de la cuenta, resumen de la semana): iguales
     *    entre sí y de altura parecida. Iban apiladas y piden ir en fila —
     *    `<Deck>`.
     *  · La curva PMC: SVG con `preserveAspectRatio="none"` y altura clavada.
     *    Es la ÚNICA gráfica de la app que al ensancharse no se escala sino que
     *    se ESTIRA (1,94× solo en horizontal a 1400px). Lleva su techo de 760px
     *    dentro del propio componente.
     *  · La lista de actividades: agrupada por día. Cada grupo es una casilla
     *    de un `<Deck>`, así que en un monitor se leen tres días de golpe
     *    donde antes había uno.
     */
    <Page>
      <h1 className="mb-6 text-2xl font-semibold text-[color:var(--color-fg)]">
        Actividades
      </h1>

      {params.connected === "1" && !errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden />
          Conexión con Strava completada.
        </div>
      )}
      {params.synced && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden />
          Sincronizadas {params.synced} actividades.
        </div>
      )}
      {errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          <AlertCircle className="size-4" aria-hidden />
          {errorMsg}
        </div>
      )}

      {status.connected ? (
          /* Header de conexión */
          <Card className="mb-6">
            <CardContent className="flex flex-col gap-3 p-4 pt-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 sm:pt-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
                  <Zap
                    className="size-5 text-[color:var(--color-brand)]"
                    aria-hidden
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-[color:var(--color-fg)]">
                    Conectado a Strava
                  </p>
                  {status.strava_athlete_id != null && (
                    <p className="text-xs text-[color:var(--color-fg-subtle)]">
                      ID #{status.strava_athlete_id}
                      {status.connected_at &&
                        ` · desde ${new Date(status.connected_at).toLocaleDateString("es-ES")}`}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <form action="/api/strava/sync" method="POST">
                  <Button type="submit" variant="brand" size="sm" formAware>
                    <RefreshCcw className="size-4" aria-hidden />
                    Sincronizar
                  </Button>
                </form>
                <RepairButton />
                <ResyncStreamsButton />
                {/* A diferencia de las píldoras de filtro de más abajo, este
                    enlace vive EN LA MISMA fila que Sincronizar/Reparar/
                    Resync/Desconectar — los cuatro son `<Button size="sm">`,
                    que ya mide 44px de alto por debajo de `lg:` (ver
                    `components/ui/button.tsx`). "Auto-sync" imita a mano el
                    aspecto de un Button (border, rounded-md, mismo padding)
                    pero es un `<Link>` suelto que se quedó en `h-8` fijo, sin
                    el `lg:` que sí tiene su primitiva hermana. Es la excepción
                    a la regla de "píldora de filtro" de este encargo: aquí
                    crecer de verdad (opción a, no el `::after` de
                    `pair-modal.tsx`) es lo que toca, porque lo contrario
                    dejaría un botón visiblemente más bajo que sus cuatro
                    vecinos en la misma fila. Mismos números que
                    `size="sm"` para que la fila quede uniforme. */}
                <Link
                  href="/strava/webhook"
                  className={cn(
                    "inline-flex h-11 max-lg:min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-xs font-medium transition-colors duration-150 lg:h-8",
                    "border border-[color:var(--color-border)] bg-transparent text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-2)]",
                  )}
                >
                  <Webhook className="size-4" aria-hidden />
                  Auto-sync
                </Link>
                <form action="/api/strava/disconnect" method="POST">
                  <Button type="submit" variant="ghost" size="sm" formAware>
                    <Unplug className="size-4" aria-hidden />
                    Desconectar
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>
      ) : (
        /* Sin Strava: una tarjeta para conectarlo, NO en lugar de la lista —
           las actividades pueden llegar por intervals.icu (Ajustes). */
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-3 p-4 pt-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 sm:pt-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-surface-2)]">
                <Zap className="size-5 text-[color:var(--color-fg-muted)]" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-medium text-[color:var(--color-fg)]">
                  Strava no está conectado
                </p>
                <p className="text-xs text-[color:var(--color-fg-subtle)]">
                  Tus actividades también llegan desde tu reloj por intervals.icu (Ajustes).
                </p>
              </div>
            </div>
            <a
              href="/api/strava/authorize"
              className={cn(
                "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors duration-150 lg:h-9",
                "bg-[color:var(--color-brand)] text-white hover:bg-[color:var(--color-brand-hover)]",
              )}
            >
              <Zap className="size-4" aria-hidden />
              Conectar con Strava
            </a>
          </CardContent>
        </Card>
      )}

          {/* Totales de la cuenta y resumen de la semana, lado a lado desde los
              640px. Son dos tarjetas de la misma familia —cifras grandes en
              rejilla de tres, altura casi idéntica— y apiladas gastaban una
              pantalla entera de alto en repetir dos veces la misma forma. Es
              justo lo que `<Deck>` existe para arreglar.

              EL `mb-3 sm:mb-0` DE LA PRIMERA NO ES DECORACIÓN, es la invariante
              del móvil. Antes cada tarjeta iba en su `<div className="mb-6">`,
              o sea 24px entre las dos; el hueco base de `<Deck>` son 12, y las
              primitivas no aceptan el hueco por parámetro (con razón: en cuanto
              una ruta puede elegirlo, catorce rutas eligen catorce). Los 12
              que faltan se ponen aquí, y solo aquí: 12 + 12 = 24, el teléfono no
              se mueve un píxel. De 640 para arriba las dos van en columnas
              distintas, ya no hay nada vertical que separar y el margen se
              apaga. */}
          {/* `items-start`: SIN esto, una «Esta semana» vacía —el aviso de una
              línea que pinta `WeeklySummary` cuando `activities` no tiene nada
              en la semana en curso— se ESTIRA por el `align-items: stretch`
              que trae `<Deck>` por defecto, hasta igualar la altura de «Tus
              totales» (que si hay `stats` puede rondar los 300px con sus tres
              periodos). El resultado, medido por el auditor el 28-ago: un
              aviso de una línea flotando arriba de una caja de ~300px que se
              queda casi entera vacía — un vacío ascendido a pieza de primer
              nivel, del mismo tamaño que la tarjeta con datos de verdad.
              `items-start` deja que cada columna del Deck mida lo que su
              contenido pida: la tarjeta con datos sigue a su altura y el
              aviso vacío vuelve a ser un aviso, no una caja casi en blanco.
              No hace falta saber POR ADELANTADO si la semana está vacía —
              `WeeklySummary` decide eso dentro— así que no hay que duplicar
              su cálculo de "lunes de esta semana" aquí para ramificar la
              maqueta: una sola clase resuelve el caso vacío Y el caso con
              datos a la vez. */}
          {stats ? (
            <Deck className="mb-6 items-start">
              <div className="mb-3 sm:mb-0">
                <AthleteStatsHeader stats={stats} />
              </div>
              <WeeklySummary activities={activities} />
            </Deck>
          ) : (
            <div className="mb-6">
              <WeeklySummary activities={activities} />
            </div>
          )}

          <section className="mb-6">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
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
                cálculo que ya usa `.partidoCurva` en `strava.module.css`. */}
            <Card className="max-w-[calc(var(--layout-chart-max)+40px)]">
              <CardContent className="p-4 sm:p-5">
                {/* Con su estado: una previsión que no se pudo leer se dice
                    («Previsión no disponible»), no se dibuja vacía. */}
                <PmcYPrevision pmc={pmc} />
              </CardContent>
            </Card>
          </section>

          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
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
                    href={f.key === "all" ? "/strava" : `/strava?sport=${f.key}`}
                    scroll={false}
                    role="tab"
                    aria-selected={active}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 min-h-11 lg:min-h-9 text-sm font-medium",
                      "transition-colors duration-150",
                      active
                        ? "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)] ring-1 ring-[color:var(--color-brand)]/30"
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
                  icon={<Zap className="size-6" aria-hidden />}
                  title="Sin actividades todavía"
                  description="Sincroniza Strava aquí o intervals.icu en Ajustes para traer tus actividades."
                />
              ) : (
                <EmptyState
                  icon={(() => { const I = activeFilterMeta?.icon ?? Zap; return <I className="size-6" aria-hidden />; })()}
                  title="Sin actividades en este deporte"
                  description="Prueba con otro filtro o sincroniza tus actividades."
                />
              )
            ) : (
              <ul className="flex flex-col gap-6">
                {grouped.map(([day, items]) => (
                  <li key={day} className="flex flex-col gap-2">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                      {formatGroupDate(day)}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {items.map((a) => (
                        <li key={a.id}>
                          <ActivityCard
                            activity={a}
                            href={`/strava/actividad/${a.id}`}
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
