/**
 * Forma de la vista «Hoy» — la frontera entre servidor y cliente.
 *
 * Vive aparte de `view-model.ts` porque ese fichero es `server-only` (importa
 * `lib/athlete/agenda.ts`) y el componente que pinta la pantalla es de
 * cliente. Aquí solo hay tipos y etiquetas: ni una consulta, ni un cálculo.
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
}

export interface DayCell {
  iso: string;
  weekday: string;
  day: number;
  isToday: boolean;
  /** Altura de la barra de carga, en px. 0 = día sin nada. */
  barPx: number;
  durationLabel: string;
  /** Color de disciplina del entreno dominante del día. */
  accent: string;
}

export interface ListItem {
  id: string;
  title: string;
  whenLabel: string;
  durationLabel: string;
  distanceLabel: string;
  discipline: AthleteAssignment["discipline_code"];
  /** Color de cumplimiento — el filete izquierdo de la tarjeta. */
  accent: string;
  complianceKind: AthleteAssignment["compliance"]["kind"];
  compliancePct: number | null;
  /** Hecho pero sin RPE ni sensación: el coach se queda sin la mitad del dato. */
  needsFeedback: boolean;
}

export interface HeroView {
  id: string;
  title: string;
  description: string;
  whenLabel: string;
  statusLabel: string;
  done: boolean;
  discipline: AthleteAssignment["discipline_code"];
  durationLabel: string;
  distanceLabel: string | null;
  structure: WorkoutStructure | null;
  strength: AthleteAssignment["strength"];
}

export interface HoyView {
  initials: string;
  phaseLabel: string | null;
  weekRange: string;
  doneCount: number;
  weekCount: number;
  kpis: WeekKpi[];
  targetTss: number | null;
  actualTss: number;
  /** % del target cumplido. `null` si el coach no fijó target. */
  tssPct: number | null;
  segments: Array<{ id: string; color: string; label: string }>;
  days: DayCell[];
  hero: HeroView | null;
  rest: ListItem[];
}

export const COMPLIANCE_LABEL: Record<
  AthleteAssignment["compliance"]["kind"],
  string
> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  pending: "Pendiente",
  unplanned: "Realizado",
};
