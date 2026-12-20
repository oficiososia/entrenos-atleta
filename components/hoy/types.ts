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
import type { CifraDeSesion } from "@/lib/workouts/cifras-de-la-sesion";
import type { WorkoutStructure } from "@/lib/workouts/structure";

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

/** Otro entreno de la semana (no el del día en foco): lo que «Mandar a mi reloj» cuenta. */
export interface ListItem {
  id: string;
  title: string;
  /** Fecha ISO. */
  iso: string;
}

export interface HeroView {
  id: string;
  title: string;
  /** «Series», «Rodaje»… (`lib/workouts/tipo-de-entreno.ts`); va junto al título. */
  tipo: AthleteAssignment["tipo"];
  description: string;
  whenLabel: string;
  statusLabel: string;
  status: AthleteAssignment["status"];
  done: boolean;
  discipline: AthleteAssignment["discipline_code"];
  /** «Natación», «Ciclismo», «Carrera», «Fuerza» o «Entreno». */
  disciplineLabel: string;
  /** Las cifras grandes de la tarjeta: «60 min · 11,2 km · 74 TSS». Vacía si no hay nada. */
  cifras: CifraDeSesion[];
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
  /** «Según tu reloj» · «De tu reloj, sin cifras», o `null` (`fuenteDeLoHecho`). */
  fuente: string | null;
  /** La asignación entera, para `PrevisualizacionDeSesion` (vista por disciplina). */
  sesion: AthleteAssignment;
}

export interface HoyView {
  phaseLabel: string | null;
  /** Hoy en largo, para la cabecera: «Martes, 28 de octubre». */
  fechaLarga: string;
  /** ¿Tiene intervals.icu conectado? Decide si «Sin datos del reloj» lleva «Cómo grabarlo». */
  conIntervals: boolean;
  days: DayCell[];
  hero: HeroView | null;
  rest: ListItem[];
  /** Día en foco (hoy, o el de `?day=`). */
  focusIso: string;
  /** "Hoy" · "Ayer" · "12 ago" — el rótulo de «En foco». */
  focusLabel: string;
  /** `true` cuando el foco es hoy: no hay filtro `?day=` activo. */
  focusIsToday: boolean;
  /**
   * Cuántas sesiones del día en foco siguen pendientes (`planned`). Decide si
   * «Marcar hecho» es el principal y si al marcar se celebra que el día queda
   * cerrado (`lib/athlete/marcar-hecho.ts`).
   */
  pendientesDelFoco: number;
  /** Las sesiones del día en foco, para `PrevisualizacionDeTransicion` (bici → carrera). */
  sesionesDelFoco: AthleteAssignment[];
}
