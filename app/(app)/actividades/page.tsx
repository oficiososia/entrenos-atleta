import type { Metadata } from "next";
import Link from "next/link";

import { getCurrentAthlete } from "@/lib/auth";
import { Page } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";
import { sportToDiscipline } from "@/lib/actividades/discipline";
import { SportIcon } from "@/components/icons/sport";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { ActivityCard, type ActivityForCard } from "@/components/actividades/activity-card";
import { RepairButton } from "@/components/actividades/repair-button";
import { TraerAhora } from "@/components/actividades/traer-ahora";
import { BloqueDeMultideporte } from "@/components/actividades/multideporte";
import { SubirActividad } from "@/components/actividades/subir-actividad";
import { leerEstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico-servidor";
import { TirarParaRecargar } from "@/components/ui/tirar-para-recargar";
import { deriveIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { WeeklySummary } from "@/components/actividades/weekly-summary";
import { createClient } from "@/lib/supabase/server";
import { getActivitiesForAthlete } from "@/lib/actividades/cached-queries";
import { Pantalla } from "@/components/layout/transiciones";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { Cielo } from "@/components/layout/cielo";
import { casillaClassName } from "@/components/ui/casilla";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { todayIso } from "@/lib/athlete/agenda";
import { lunesDeLaSemana } from "@/lib/workouts/tipo-de-entreno";
import { tituloDelDia } from "@/lib/athlete/vista-del-calendario";

import { multideportesDe, type Multideporte } from "@/lib/actividades/multideporte";
import s from "@/components/actividades/pantalla.module.css";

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

/** Las del día, con cada triatlón junto en el sitio de su primera ficha. */
function juntarMultideportes(items: ActivityForCard[]): Array<ActivityForCard | Multideporte<ActivityForCard>> {
  const grupos = multideportesDe(items);
  if (grupos.length === 0) return items;
  const puestos = new Set<Multideporte<ActivityForCard>>();
  return items.flatMap((a): Array<ActivityForCard | Multideporte<ActivityForCard>> => {
    const grupo = grupos.find((g) => g.tramos.includes(a));
    if (!grupo) return [a];
    if (puestos.has(grupo)) return [];
    puestos.add(grupo);
    return [grupo];
  });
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
 * resumen de la semana y la lista por días (la PMC, desde el 14-nov, en Analítica).
 *
 * Las actividades llegan desde el reloj por intervals.icu (`/integraciones`);
 * esta pantalla no conecta nada, solo enseña lo que hay.
 *
 * Amanecer (2-nov-2026): el cielo arriba (`<Cielo>`), el título grande sobre
 * él y cada bloque en vidrio; las actividades, fichas de vidrio con la raya de
 * su disciplina (`activity-card.tsx`). Los días se titulan como el detalle del
 * día del calendario (`tituloDelDia`).
 */
export default async function ActividadesPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; subir?: string }>;
}) {
  const params = await searchParams;
  // El interruptor del reloj automático (lib/intervals-icu/reloj-automatico.ts):
  // sin él, ni «Traer ahora» (no hay de dónde) ni «conecta tu reloj».
  const reloj = await leerEstadoDelReloj();
  const athlete = await getCurrentAthlete();
  const hoy = todayIso();
  // Sesiones marcadas como hechas esta semana (con o sin actividad del reloj):
  // «0 actividades» no puede convivir con una sesión hecha (QA 8-nov, N-01).
  // Sale a la vez que lo de abajo (14-nov-2026, carga): antes iba después.
  const marcadasComoHechasP: Promise<number> = athlete
    ? createClient()
        .then((sb) =>
          sb
            .from("workout_assignments")
            .select("id", { count: "exact", head: true })
            .eq("status", "completed")
            .gte("scheduled_date", lunesDeLaSemana(hoy))
            .lte("scheduled_date", hoy),
        )
        .then((r) => r.count ?? 0)
        .catch(() => 0)
    : Promise.resolve(0);
  // La carga (la PMC) ya no vive aquí: es la primera tarjeta de Analítica
  // desde el 14-nov (plan de intuitividad, P3). Aquí, solo la lista.
  const activities: ActivityForCard[] = athlete ? await getActivitiesForAthlete(athlete.id) : [];

  const marcadasComoHechas = await marcadasComoHechasP;

  const sportFilter = parseSportFilter(params.sport);
  const filteredActivities = filterBySport(activities, sportFilter);
  const grouped = groupByDay(filteredActivities);
  const sportCounts = countByFilter(activities);
  const activeFilterMeta = SPORT_FILTERS.find((f) => f.key === sportFilter);
  // Sin intervals.icu no hay de dónde traer. Y sin reloj automático tampoco:
  // el id en la ficha de antes del 20-dic ya no trae nada.
  const conIcu = reloj.automatico && deriveIntervalsIcuStatus(athlete?.intervals_icu_athlete_id).configured;

  return (
    /* `<Page>` pone la medida y la pantalla entera es UNA columna con la de la
     * PMC (`--layout-chart-max` + el relleno de la tarjeta): en el iPad
     * apaisado una ficha a todo el lienzo eran 1000 px de tres cifras. Tres
     * clases de contenido:
     *
     *  · El resumen de la semana: una tarjeta de cifras.
     *  · La curva PMC: SVG con `preserveAspectRatio="none"` y altura clavada.
     *    Es la ÚNICA gráfica de la app que al ensancharse no se escala sino que
     *    se ESTIRA. Lleva su techo de 760px dentro del propio componente.
     *  · La lista de actividades: agrupada por día.
     */
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page>
          {/* Tirar hacia abajo, arriba del todo, vuelve a pedir la lista (solo
              datos: lo del reloj lo trae «Traer ahora»). Fijo: no ocupa sitio. */}
          <TirarParaRecargar />
          <EntradaEscalonada className="flex max-w-[calc(var(--layout-chart-max)+40px)] flex-col gap-6">
            <header className={`cabecera-marca ${s.cabecera}`}>
              <h1 className={s.titular}>Actividades</h1>
              {/* «Volver a emparejar» vuelve a pedir el emparejado con tus
                  sesiones (la actividad llegó antes que la sesión, o se movió
                  la sesión). Sin actividades no hay nada que emparejar. */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Lo entrenado, ya, sin esperar al cron de la mañana. */}
                {conIcu && <TraerAhora />}
                {/* El .FIT a mano, uno o varios: lo único que entra mientras no se traiga de intervals.icu. */}
                {athlete && <SubirActividad abrirAlEntrar={params.subir === "1"} />}
                {activities.length > 0 && <RepairButton />}
              </div>
            </header>

            {/* Sin ninguna actividad (ni sesiones marcadas), «Esta semana, 0
                actividades» solo repetía el vacío de abajo («Sin actividades
                todavía · Conectar mi reloj»), que es el que dice qué hacer. */}
            {(activities.length > 0 || marcadasComoHechas > 0) && (
              <WeeklySummary activities={activities} marcadasComoHechas={marcadasComoHechas} />
            )}

            <section>
              <h2 className="rotulo">Actividades recientes</h2>

              {/* Los filtros, en UNA fila que se desliza con su flecha y su
                  desvanecido (B-21): envueltos en dos filas, «Natación» caía sola
                  abajo. Cada uno es el chip del sistema (`casillaClassName`,
                  píldora de 40 con diana de 44); el elegido, `aria-current`. */}
              {activities.length > 0 && (
                <DesplazableHorizontal
                  etiqueta="Filtrar por deporte"
                  anteriores="Ver deportes anteriores"
                  siguientes="Ver más deportes"
                  className="mb-5"
                  clasePista={s.filtros}
                >
                  {SPORT_FILTERS.map((f) => {
                    const active = f.key === sportFilter;
                    return (
                      <Link
                        key={f.key}
                        href={f.key === "all" ? "/actividades" : `/actividades?sport=${f.key}`}
                        scroll={false}
                        aria-current={active ? "page" : undefined}
                        className={cn(casillaClassName(active), "whitespace-nowrap")}
                      >
                        {f.discipline && (
                          <SportIcon discipline={f.discipline} className="size-4" aria-hidden />
                        )}
                        <span>{f.label}</span>
                        <span className={s.filtroCuenta}>{sportCounts[f.key]}</span>
                      </Link>
                    );
                  })}
                </DesplazableHorizontal>
              )}

              {/* Vacíos en una línea, sin caja ni icono. */}
              {grouped.length === 0 ? (
                activities.length === 0 ? (
                  reloj.automatico ? (
                    <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                      Sin actividades todavía. Súbela con «Subir actividad» o{" "}
                      <Link
                        href="/integraciones"
                        className="inline-flex min-h-11 items-center font-semibold text-[color:var(--color-fg)] underline underline-offset-4"
                      >
                        conecta tu reloj
                      </Link>
                      .
                    </p>
                  ) : (
                    // Sin reloj automático no llega nada solo: el único camino es subirla.
                    <div className="flex flex-col items-start gap-3">
                      <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                        Sin actividades todavía. Sube los .FIT de tu reloj o de Garmin Connect, uno o varios a la vez, y cada uno se une a su sesión.
                      </p>
                      {athlete && <SubirActividad />}
                    </div>
                  )
                ) : (
                  <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
                    Sin actividades de {activeFilterMeta?.label.toLowerCase() ?? "este deporte"}.
                  </p>
                )
              ) : (
                <ul className="flex flex-col gap-6">
                  {grouped.map(([day, items]) => (
                    <li key={day}>
                      <h3 className={s.dia}>{tituloDelDia(day, hoy)}</h3>
                      <ul className="flex flex-col gap-3">
                        {juntarMultideportes(items).map((x) =>
                          "tramos" in x ? (
                            <li key={x.tramos[0].id}>
                              <BloqueDeMultideporte
                                nombre={x.nombre}
                                total_s={x.total_s}
                                transiciones={x.transiciones}
                                fichas={x.tramos.map((a) => ({ id: a.id, ficha: <ActivityCard activity={a} href={`/actividades/${a.id}`} /> }))}
                              />
                            </li>
                          ) : (
                            <li key={x.id}>
                              <ActivityCard activity={x} href={`/actividades/${x.id}`} />
                            </li>
                          ),
                        )}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Actividades" };
