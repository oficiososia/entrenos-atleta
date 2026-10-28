import "server-only";

import {
  WEEKDAY_SHORT,
  complianceColorVar,
  dayNum,
  monthName,
  relativeDay,
  weekIsosOf,
  weekLoad,
  weekRangeLabel,
  weekTrend,
  weekdayIndex,
  weekdayLongFromIso,
  weeklySummary,
  estaHecha,
  type Trend,
} from "@/lib/athlete/agenda";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { CurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { disciplineColor } from "@/lib/design/tokens";
import { formatDistance, formatDuration } from "@/lib/actividades/format";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";

import { ritmoObjetivoDeSesion } from "./ajuste-calor";
import {
  COMPLIANCE_LABEL,
  type DayCell,
  type HeroView,
  type HoyView,
  type ListItem,
  type WeekKpi,
} from "./types";

/**
 * Vista de la pantalla «Hoy»: traduce lo que YA calculan `lib/athlete/*` a
 * datos planos que puede consumir un componente de cliente.
 *
 * Aquí NO se calcula nada de entreno. Cada número sale de una función que ya
 * existía —`weeklySummary`, `weekTrend`, `weekLoad`, `complianceColorVar`,
 * `weekRangeLabel`— y lo único que se hace es darle formato y nombre. La
 * frontera existe porque `lib/athlete/agenda.ts` es `server-only` y la
 * pantalla necesita estado (abrir la hoja, marcar hecho): el servidor calcula,
 * el cliente pinta.
 *
 * Promovido desde `app/preview-diseno/full/view-model.ts` sin tocar ni una
 * fórmula. Lo añadido es el DÍA EN FOCO (`focusIso`), que en el banco de
 * pruebas era siempre hoy y en la app puede venir por `?day=YYYY-MM-DD`, y los
 * eventos objetivo de la tira semanal — dos cosas que la pantalla vieja ya
 * hacía y que no se pueden perder al promover.
 */

/**
 * Duración en la tira de días, en formato `h:mm` ("2:41", "0:45").
 *
 * NO se usa `formatDuration` aquí, y no es un capricho: la tira son SIETE
 * columnas dentro de 390px, o sea ~43px útiles por celda. "2h 41min" mide unos
 * 46px a 11px de letra, así que rompe línea y descuadra la fila entera. El
 * prototipo también usa `h:mm` en este sitio. En el resto de la pantalla
 * (objetivos del hero, lista de la semana) sí manda `formatDuration`, que es
 * más legible cuando hay sitio.
 */
function stripDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}

/** "Hoy" · "Ayer" · "Lun 3 ago" */
function whenLabel(iso: string, todayIso: string): string {
  const rel = relativeDay(iso, todayIso);
  if (rel) return rel;
  return `${WEEKDAY_SHORT[weekdayIndex(iso)]} ${dayNum(iso)} ${monthName(iso)}`;
}

/** «Martes, 28 de octubre». El ISO es un día civil: se formatea en UTC para no correrlo. */
export function fechaLarga(iso: string): string {
  const s = new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return s.charAt(0).toLocaleUpperCase("es-ES") + s.slice(1);
}

/** El nombre de la disciplina de la tarjeta. La fuerza no tiene `discipline_code`: la dicen sus ejercicios. */
function disciplineLabelOf(a: AthleteAssignment): string {
  if (a.discipline_code) return DISCIPLINE_META[a.discipline_code].label;
  return a.strength.length > 0 ? "Fuerza" : "Entreno";
}

/**
 * Duración en la meta de la tarjeta: «45 min», «60 min», y a partir de hora y
 * media «1 h 30 min» / «2 h». Es el formato del handoff de Nexo para esta
 * línea («60 min · 11,2 km · 74 TSS»). NO se cambia `formatDuration` para
 * esto: se usa en toda la app y su forma («1h 0min») tiene otros dueños.
 */
export function duracionDeMeta(seconds: number): string {
  const minutos = Math.round(seconds / 60);
  if (minutos < 90) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

/**
 * «60 min · 11,2 km · 74 TSS»: lo planificado que haya, en ese orden. La
 * distancia con el formateador del resto de la pantalla; lo que falta no se
 * rellena con «—».
 */
function metaLabelOf(a: AthleteAssignment): string {
  const partes: string[] = [];
  if (a.planned?.duration_s) partes.push(duracionDeMeta(a.planned.duration_s));
  if (a.planned?.distance_m) partes.push(formatDistance(a.planned.distance_m, a.discipline_code));
  if (a.planned_tss != null && a.planned_tss > 0) partes.push(`${Math.round(a.planned_tss)} TSS`);
  // La fuerza no tiene duración ni perfil de zonas: dice cuántos ejercicios
  // son (la lista entera vive en «Ver la sesión» desde el 28-oct).
  if (a.strength.length > 0) partes.push(`${a.strength.length} ${a.strength.length === 1 ? "ejercicio" : "ejercicios"}`);
  return partes.join(" · ");
}

function trendOf(t: Trend): Trend | null {
  return t;
}

export function buildHoyView({
  assignments,
  previousWeek,
  micro,
  todayIso,
  focusIso,
  eventsByDate,
  conIntervals = false,
}: {
  /** La semana en curso, tal cual la devuelve `fetchMyAssignments`. */
  assignments: AthleteAssignment[];
  /** La semana anterior. `null` → sin flechas de tendencia. */
  previousWeek: AthleteAssignment[] | null;
  micro: CurrentMicrocycleTarget | null;
  todayIso: string;
  /**
   * Día que se está mirando. Por defecto hoy; con `?day=` es otro día de la
   * semana. Es exactamente el `focusDate = filterDate ?? todayIso` que ya
   * tenía la pantalla anterior.
   */
  focusIso?: string;
  /** Eventos objetivo por fecha — `eventsByDateSet()` de `goal-events`. */
  eventsByDate?: Map<string, GoalEvent[]>;
  /** ¿Tiene intervals.icu conectado? (`!sinNingunaConexion`). */
  conIntervals?: boolean;
}): HoyView {
  const week = weekIsosOf(todayIso);
  const focus = focusIso ?? todayIso;
  const summary = weeklySummary(assignments, week);

  // Tendencia solo si HAY con qué comparar. Una flecha verde contra una semana
  // vacía diría "has mejorado" cuando lo que pasa es que no hay dato.
  const trend =
    previousWeek && previousWeek.length > 0
      ? weekTrend(
          summary,
          weeklySummary(previousWeek, weekIsosOf(previousWeek[0].scheduled_date)),
        )
      : null;

  const loads = weekLoad(assignments, week);

  const byDay = new Map<string, AthleteAssignment[]>();
  for (const a of assignments) {
    const list = byDay.get(a.scheduled_date) ?? [];
    list.push(a);
    byDay.set(a.scheduled_date, list);
  }

  const days: DayCell[] = week.map((iso, i) => {
    const items = byDay.get(iso) ?? [];
    const load = loads[i];
    const dayEvents = eventsByDate?.get(iso) ?? [];
    return {
      iso,
      weekday: WEEKDAY_SHORT[i],
      day: dayNum(iso),
      isToday: iso === todayIso,
      isFocused: iso === focus,
      durationLabel: load > 0 ? stripDuration(load) : "",
      dots: [...new Set(items.map((a) => disciplineColor(a.discipline_code)))].slice(0, 3),
      eventLabel:
        dayEvents.length > 0
          ? `Evento: ${dayEvents.map((e) => `${e.priority} · ${e.name}`).join(", ")}`
          : null,
    };
  });

  const focusItems = byDay.get(focus) ?? [];
  // Misma regla que la pantalla anterior: si el día tiene varios entrenos, el
  // que manda en «En foco» es el que queda por hacer, no el primero de la
  // lista. Un atleta que ya nadó por la mañana necesita ver la tirada de la
  // tarde, no la que acaba de terminar.
  const heroA =
    focusItems.find((a) => a.status === "planned") ?? focusItems[0] ?? null;

  const focusLabel = relativeDay(focus, todayIso) ?? `${dayNum(focus)} ${monthName(focus)}`;

  const hero: HeroView | null = heroA
    ? {
        id: heroA.id,
        title: heroA.title,
        description: heroA.description,
        whenLabel: `${focusLabel} · ${weekdayLongFromIso(focus)} ${dayNum(focus)} ${monthName(focus)}`,
        statusLabel:
          heroA.status === "completed"
            ? "Hecho"
            : heroA.status === "skipped"
              ? "Omitido"
              : "Pendiente",
        status: heroA.status,
        done: heroA.status === "completed",
        discipline: heroA.discipline_code,
        disciplineLabel: disciplineLabelOf(heroA),
        durationLabel: formatDuration(heroA.planned?.duration_s || null),
        distanceLabel: heroA.planned?.distance_m
          ? formatDistance(heroA.planned.distance_m)
          : null,
        metaLabel: metaLabelOf(heroA),
        structure: heroA.structure,
        bloques: heroA.bloques,
        strength: heroA.strength,
        // SOLO carrera: `ritmoObjetivoDeSesion` no sabe de disciplinas (es
        // aritmética pura, duración/distancia), así que el guardia va aquí.
        // Sin él, una bici o una natación con distancia planificada también
        // sacarían un número con pinta de ritmo — y `AjusteCalorBanner` solo
        // vuelve a comprobar la disciplina dentro de la server action, no en
        // esta puerta de `HoyScreen`.
        paceTargetSKm:
          heroA.discipline_code === "carrera"
            ? ritmoObjetivoDeSesion(heroA.planned)
            : null,
        iso: heroA.scheduled_date,
        rpe: heroA.athlete_rpe,
        feeling: heroA.athlete_feeling,
        feedback: heroA.athlete_feedback,
        sinDatosDelReloj: heroA.sin_datos_del_reloj,
      }
    : null;

  // El resto de la semana, de lo más reciente a lo más lejano: lo de ayer
  // interesa más que lo del lunes.
  const rest: ListItem[] = assignments
    .filter((a) => a.id !== heroA?.id)
    .slice()
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date))
    .map((a) => ({
      id: a.id,
      title: a.title,
      whenLabel: whenLabel(a.scheduled_date, todayIso),
      durationLabel: formatDuration(a.planned?.duration_s || null),
      distanceLabel: a.planned?.distance_m
        ? formatDistance(a.planned.distance_m)
        : "",
      discipline: a.discipline_code,
      accent: complianceColorVar(a.compliance.kind),
      complianceKind: a.compliance.kind,
      compliancePct: a.compliance.pct,
      needsFeedback:
        a.status === "completed" &&
        a.athlete_rpe == null &&
        !a.athlete_feeling &&
        !a.athlete_feedback,
      iso: a.scheduled_date,
    }));

  const kpis: WeekKpi[] = [
    {
      key: "entrenos",
      value: String(summary.count),
      suffix: summary.count === 1 ? " entreno" : " entrenos",
      trend: trend ? trendOf(trend.entrenos) : null,
    },
    {
      key: "tiempo",
      // «0s» no se lee; y lo hecho se entiende mejor contra lo planificado.
      value: summary.time_s > 0 ? formatDuration(summary.time_s) : "0 min",
      suffix: summary.planned_time_s > 0 ? ` de ${formatDuration(summary.planned_time_s)}` : "",
      trend: trend ? trendOf(trend.time) : null,
      segunPlan: summary.segun_plan > 0,
    },
    {
      key: "desnivel",
      value: `${Math.round(summary.elev_m).toLocaleString("es-ES")} m`,
      suffix: "",
      trend: trend ? trendOf(trend.elev) : null,
    },
    {
      key: "tss",
      value: `${summary.tss} TSS`,
      suffix: "",
      trend: trend ? trendOf(trend.tss) : null,
      segunPlan: summary.segun_plan > 0,
    },
  ];

  return {
    phaseLabel: micro?.mesocycleLabel ?? null,
    fechaLarga: fechaLarga(todayIso),
    weekRange: weekRangeLabel(week),
    doneCount: assignments.filter(estaHecha).length,
    weekCount: assignments.length,
    kpis,
    targetTss: micro?.targetTss ?? null,
    actualTss: summary.tss,
    actualTssSegunPlan: summary.segun_plan > 0,
    conIntervals,
    tssPct:
      micro?.targetTss && micro.targetTss > 0
        ? Math.round((summary.tss / micro.targetTss) * 100)
        : null,
    segments: assignments
      .slice()
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
      .map((a) => ({
        id: a.id,
        color: complianceColorVar(a.compliance.kind),
        label: `${a.title} · ${COMPLIANCE_LABEL[a.compliance.kind]}`,
      })),
    days,
    hero,
    rest,
    focusIso: focus,
    focusLabel,
    focusIsToday: focus === todayIso,
  };
}
