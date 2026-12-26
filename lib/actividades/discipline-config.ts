/**
 * Configuración de visualización por `sport_type` (vocabulario común).
 * Define qué tiles, secciones, unidades y métricas son relevantes para
 * cada deporte específico (Run vs TrailRun vs VirtualRun, Ride vs EBike,
 * Swim, etc.) en el detalle de una actividad.
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";
import { DEPORTES_DE_FUERZA, sportToDiscipline } from "./discipline";

/**
 * Deportes que se hacen sin ir a ningún sitio: ni recorrido, ni distancia, ni
 * velocidad (la del reloj en un gimnasio es ruido: «1,1 km/h»). `Workout` es
 * además lo que llega de un deporte que no conocemos, así que quien lo pinta
 * mira también si la actividad trae recorrido (`seDesplaza`).
 */
const SIN_DESPLAZAMIENTO: ReadonlySet<string> = new Set([
  ...DEPORTES_DE_FUERZA,
  "Workout",
  "HighIntensityIntervalTraining",
  "Yoga",
  "Pilates",
  "Elliptical",
  "StairStepper",
  "RockClimbing",
  "Tennis",
  "TableTennis",
  "Padel",
  "Pickleball",
  "Racquetball",
  "Squash",
  "Badminton",
]);

/** ¿Tiene sentido hablar de recorrido y de velocidad? En fuerza nunca, aunque el reloj diga algo. */
export function seDesplaza(sport_type: string | null | undefined, conTraza = false): boolean {
  if (!sport_type || !SIN_DESPLAZAMIENTO.has(sport_type)) return true;
  return conTraza && !DEPORTES_DE_FUERZA.includes(sport_type);
}

export type CadenceKind = "ppm" | "rpm" | "strokes" | null;

export interface SportDisplayConfig {
  discipline: DisciplineCode | null;
  /** Etiqueta para la intensidad principal (ritmo/velocidad). */
  intensityLabel: "Ritmo" | "Velocidad" | "Ritmo /100m";
  cadenceKind: CadenceKind;
  showElevation: boolean;
  showPower: boolean;
  /** Sección específica de natación (largos + SWOLF). */
  showSwimLengths: boolean;
  /** ¿La velocidad máxima como tile? Sí salvo en Swim. */
  showMaxSpeed: boolean;
}

/**
 * Resuelve la configuración de presentación a partir del `sport_type`
 * (`Run`, `TrailRun`, `Ride`, `EBikeRide`, `Swim`...).
 */
export function getSportConfig(
  sport_type: string | null | undefined,
): SportDisplayConfig {
  const discipline = sportToDiscipline(sport_type);

  if (discipline === "natacion") {
    return {
      discipline,
      intensityLabel: "Ritmo /100m",
      cadenceKind: "strokes",
      showElevation: false,
      showPower: false,
      showSwimLengths: true,
      showMaxSpeed: false,
    };
  }

  if (discipline === "ciclismo") {
    const isEBike =
      sport_type === "EBikeRide" || sport_type === "EMountainBikeRide";
    return {
      discipline,
      intensityLabel: "Velocidad",
      cadenceKind: "rpm",
      showElevation: true,
      showPower: !isEBike, // las e-bikes falsean la potencia
      showSwimLengths: false,
      showMaxSpeed: true,
    };
  }

  if (discipline === "carrera") {
    const isVirtual = sport_type === "VirtualRun";
    return {
      discipline,
      intensityLabel: "Ritmo",
      cadenceKind: "ppm",
      showElevation: !isVirtual,
      showPower: true, // raro (Stryd) pero válido si existe
      showSwimLengths: false,
      showMaxSpeed: true,
    };
  }

  // Default (sin disciplina interna conocida)
  return {
    discipline: null,
    intensityLabel: "Velocidad",
    cadenceKind: null,
    showElevation: true,
    showPower: false,
    showSwimLengths: false,
    showMaxSpeed: true,
  };
}
