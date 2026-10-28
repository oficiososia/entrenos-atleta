/**
 * Forma de la vista «Hoy» — la frontera entre servidor y cliente.
 *
 * Vive aparte de `view-model.ts` porque ese fichero es `server-only` (importa
 * `lib/athlete/agenda.ts`) y el componente que pinta la pantalla es de
 * cliente. Aquí solo hay tipos y etiquetas: ni una consulta, ni un cálculo.
 *
 * Promovido tal cual desde `app/preview-diseno/full/types.ts`. Lo único que se
 * ha añadido son los campos que la app real necesita y el banco de pruebas no
 * tenía: el evento objetivo del día (`eventLabel`) y el día en foco cuando el
 * atleta navega con `?day=`.
 */
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { Trend } from "@/lib/athlete/agenda";
import type { WorkoutStructure } from "@/lib/workouts/structure";

export type { Trend };

export interface WeekKpi {
  key: "entrenos" | "tiempo" | "desnivel" | "tss";
  value: string;
  /** Sufijo en tinta apagada, si lo hay (" entrenos"). */
  suffix: string;
  /** `null` cuando no hay semana anterior con la que comparar. */
  trend: Trend | null;
  /** Incluye lo planificado de sesiones marcadas sin datos del reloj (`WeeklySummary.segun_plan`): «≈». */
  segunPlan?: boolean;
}

export interface DayCell {
  iso: string;
  weekday: string;
  day: number;
  isToday: boolean;
  /** El día que se está mirando (hoy, o el que llega por `?day=`). */
  isFocused: boolean;
  /** «1:30» — lo planificado del día; vacío si no hay nada. Va en el nombre accesible del día. */
  durationLabel: string;
  /**
   * Un punto por disciplina distinta del día (como mucho tres), en su color:
   * lo que pinta la tira de Nexo bajo cada número. Vacío = día sin sesión.
   */
  dots: string[];
  /** Evento objetivo (A/B/C) en ese día, si lo hay. Anillo dorado en la tira. */
  eventLabel: string | null;
}

export interface ListItem {
  id: string;
  title: string;
  whenLabel: string;
  durationLabel: string;
  distanceLabel: string;
  discipline: AthleteAssignment["discipline_code"];
  /** Color de cumplimiento. Era el filete izquierdo de la fila; desde el
   *  rediseño premium la fila no lo pinta (lo dice su etiqueta de estado). */
  accent: string;
  complianceKind: AthleteAssignment["compliance"]["kind"];
  compliancePct: number | null;
  /** Hecho pero sin RPE ni sensación: el coach se queda sin la mitad del dato. */
  needsFeedback: boolean;
  /** Fecha ISO — para enlazar al detalle del día. */
  iso: string;
}

export interface HeroView {
  id: string;
  title: string;
  description: string;
  whenLabel: string;
  statusLabel: string;
  status: AthleteAssignment["status"];
  done: boolean;
  discipline: AthleteAssignment["discipline_code"];
  /** «Natación», «Ciclismo», «Carrera», «Fuerza» o «Entreno». */
  disciplineLabel: string;
  durationLabel: string;
  distanceLabel: string | null;
  /** La meta de la tarjeta en una línea: «60 min · 11,2 km · 74 TSS». Vacía si no hay nada. */
  metaLabel: string;
  structure: WorkoutStructure | null;
  /** Tu entreno por bloques (una fila por serie); null = se enseña `description`. */
  bloques: AthleteAssignment["bloques"];
  strength: AthleteAssignment["strength"];
  /**
   * Ritmo objetivo de la sesión, en segundos/km — solo tiene sentido con
   * distancia planificada. Lo usa `AjusteCalorBanner` para calcular el
   * ajuste por calor (SOLO carrera, ver `lib/meteo/ajuste-ritmo.ts`); en
   * cualquier otra disciplina va `null` y el banner ni se monta.
   */
  paceTargetSKm: number | null;
  /** Fecha ISO del entreno en foco — para el enlace «Ver». */
  iso: string;
  /** Valores ya guardados, para que la hoja no los pierda al reabrirse. */
  rpe: number | null;
  feeling: AthleteAssignment["athlete_feeling"];
  feedback: string | null;
  /** La marcaste hecha y no llegó ninguna actividad (`sin_datos_del_reloj`). */
  sinDatosDelReloj: boolean;
}

export interface HoyView {
  phaseLabel: string | null;
  /** Hoy en largo, para la cabecera: «Martes, 28 de octubre». */
  fechaLarga: string;
  weekRange: string;
  doneCount: number;
  weekCount: number;
  kpis: WeekKpi[];
  targetTss: number | null;
  actualTss: number;
  /** `actualTss` incluye lo planificado de sesiones marcadas sin datos del reloj. */
  actualTssSegunPlan: boolean;
  /** ¿Tiene intervals.icu conectado? Decide si «Sin datos del reloj» lleva «Cómo grabarlo». */
  conIntervals: boolean;
  /** % del target cumplido. `null` si el coach no fijó target. */
  tssPct: number | null;
  segments: Array<{ id: string; color: string; label: string }>;
  days: DayCell[];
  hero: HeroView | null;
  rest: ListItem[];
  /** Día en foco (hoy, o el de `?day=`). */
  focusIso: string;
  /** "Hoy" · "Ayer" · "12 ago" — el rótulo de «En foco». */
  focusLabel: string;
  /** `true` cuando el foco es hoy: no hay filtro `?day=` activo. */
  focusIsToday: boolean;
}

export const COMPLIANCE_LABEL: Record<
  AthleteAssignment["compliance"]["kind"],
  string
> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  "sin-dato": "Sin datos",
  pending: "Pendiente",
  unplanned: "Realizado",
};
