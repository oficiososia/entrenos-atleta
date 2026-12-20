import "server-only";

import {
  WEEKDAY_SHORT,
  dayNum,
  monthName,
  relativeDay,
  weekIsosOf,
  weekLoad,
  weekdayLongFromIso,
} from "@/lib/athlete/agenda";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { CurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import { disciplineColor } from "@/lib/design/tokens";
import { cifrasDeLaAsignacion, fuenteDeLaAsignacion } from "@/lib/workouts/cifras-de-la-sesion";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";

import { ritmoObjetivoDeSesion } from "./ajuste-calor";
import type { DayCell, HeroView, HoyView, ListItem } from "./types";

/**
 * Vista de la pantalla «Hoy»: traduce lo que YA calculan `lib/athlete/*` a
 * datos planos que puede consumir un componente de cliente.
 *
 * Aquí NO se calcula nada de entreno. Cada número sale de una función que ya
 * existía —`weekLoad`, `relativeDay`…— y lo único que se hace es darle formato
 * y nombre. Las cifras de la semana (hecho de planificado, cumplimiento) ya no
 * salen de aquí desde el 29-oct: son del panel, con las cuentas del calendario
 * (`lib/athlete/panel-de-hoy.ts`). La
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
 * prototipo también usa `h:mm` en este sitio. Las cifras grandes de la
 * sesión tienen su propio formato, compartido con el detalle del día
 * (`lib/workouts/cifras-de-la-sesion.ts`).
 */
function stripDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}`;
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

export function buildHoyView({
  assignments,
  micro,
  todayIso,
  focusIso,
  eventsByDate,
  conIntervals = false,
}: {
  /** La semana en curso, tal cual la devuelve `fetchMyAssignments`. */
  assignments: AthleteAssignment[];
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
        tipo: heroA.tipo,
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
        // Las mismas cifras que el detalle del día (`lib/workouts/cifras-de-la-sesion.ts`).
        cifras: cifrasDeLaAsignacion(heroA),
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
        fuente: fuenteDeLaAsignacion(heroA),
        sesion: heroA,
      }
    : null;

  // El resto de la semana (lo que «Mandar a mi reloj» cuenta como «lo que
  // queda»), de lo más reciente a lo más lejano.
  const rest: ListItem[] = assignments
    .filter((a) => a.id !== heroA?.id)
    .slice()
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date))
    .map((a) => ({ id: a.id, title: a.title, iso: a.scheduled_date }));

  return {
    phaseLabel: micro?.mesocycleLabel ?? null,
    fechaLarga: fechaLarga(todayIso),
    conIntervals,
    days,
    hero,
    rest,
    focusIso: focus,
    focusLabel,
    focusIsToday: focus === todayIso,
    pendientesDelFoco: focusItems.filter((a) => a.status === "planned").length,
    sesionesDelFoco: focusItems,
  };
}
