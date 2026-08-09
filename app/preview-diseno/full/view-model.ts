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
  type Trend,
} from "@/lib/athlete/agenda";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { CurrentMicrocycleTarget } from "@/lib/athlete/microcycle";
import { disciplineColor } from "@/lib/design/tokens";
import { formatDistance, formatDuration } from "@/lib/strava/format";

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
 */

/** Iniciales del atleta para el avatar (máximo dos). */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}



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

function trendOf(t: Trend): Trend | null {
  return t;
}

export function buildHoyView({
  assignments,
  previousWeek,
  micro,
  athleteName,
  todayIso,
}: {
  /** La semana en curso, tal cual la devuelve `fetchMyAssignments`. */
  assignments: AthleteAssignment[];
  /** La semana anterior. `null` → sin flechas de tendencia. */
  previousWeek: AthleteAssignment[] | null;
  micro: CurrentMicrocycleTarget | null;
  athleteName: string;
  todayIso: string;
}): HoyView {
  const week = weekIsosOf(todayIso);
  const summary = weeklySummary(assignments, week);

  // Tendencia solo si HAY con qué comparar. Una flecha verde contra una semana
  // vacía diría "has mejorado" cuando lo que pasa es que no hay dato.
  const trend =
    previousWeek && previousWeek.length > 0
      ? weekTrend(summary, weeklySummary(previousWeek, weekIsosOf(previousWeek[0].scheduled_date)))
      : null;

  const loads = weekLoad(assignments, week);
  const maxLoad = Math.max(...loads, 1);

  const byDay = new Map<string, AthleteAssignment[]>();
  for (const a of assignments) {
    const list = byDay.get(a.scheduled_date) ?? [];
    list.push(a);
    byDay.set(a.scheduled_date, list);
  }

  const days: DayCell[] = week.map((iso, i) => {
    const items = byDay.get(iso) ?? [];
    const load = loads[i];
    return {
      iso,
      weekday: WEEKDAY_SHORT[i],
      day: dayNum(iso),
      isToday: iso === todayIso,
      // 36px es la altura máxima de la barra en la tira; el suelo de 8px hace
      // visible un día con muy poca carga sin igualarlo a uno vacío.
      barPx: load > 0 ? Math.max(8, Math.round((load / maxLoad) * 36)) : 0,
      durationLabel: load > 0 ? stripDuration(load) : "",
      accent: items[0]
        ? disciplineColor(items[0].discipline_code)
        : "var(--color-border)",
    };
  });

  const todayItems = byDay.get(todayIso) ?? [];
  const heroA = todayItems[0] ?? null;

  const hero: HeroView | null = heroA
    ? {
        id: heroA.id,
        title: heroA.title,
        description: heroA.description,
        whenLabel: `Hoy · ${weekdayLongFromIso(todayIso)} ${dayNum(todayIso)} ${monthName(todayIso)}`,
        statusLabel:
          heroA.status === "completed"
            ? "Hecho"
            : heroA.status === "skipped"
              ? "Omitido"
              : "Pendiente",
        done: heroA.status === "completed",
        discipline: heroA.discipline_code,
        durationLabel: formatDuration(heroA.planned?.duration_s ?? null),
        distanceLabel: heroA.planned?.distance_m
          ? formatDistance(heroA.planned.distance_m)
          : null,
        structure: heroA.structure,
        strength: heroA.strength,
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
      durationLabel: formatDuration(a.planned?.duration_s ?? null),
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
      value: formatDuration(summary.time_s),
      suffix: "",
      trend: trend ? trendOf(trend.time) : null,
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
    },
  ];

  return {
    initials: initialsOf(athleteName),
    phaseLabel: micro?.mesocycleLabel ?? null,
    weekRange: weekRangeLabel(week),
    doneCount: assignments.filter((a) => a.status === "completed").length,
    weekCount: assignments.length,
    kpis,
    targetTss: micro?.targetTss ?? null,
    actualTss: summary.tss,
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
  };
}
