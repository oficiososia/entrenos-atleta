/**
 * Configuración de visualización por sport_type de Strava.
 * Define qué tiles, secciones, unidades y métricas son relevantes para
 * cada deporte específico (Run vs TrailRun vs VirtualRun, Ride vs EBike,
 * Swim, etc.). Basado en cómo Strava muestra sus propias páginas de detalle.
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";
import { sportToDiscipline } from "./discipline";

export type CadenceKind = "ppm" | "rpm" | "strokes" | null;

export interface SportDisplayConfig {
  discipline: DisciplineCode | null;
  /** Etiqueta para la intensidad principal (ritmo/velocidad). */
  intensityLabel: "Ritmo" | "Velocidad" | "Ritmo /100m";
  cadenceKind: CadenceKind;
  showElevation: boolean;
  showPower: boolean;
  showMap: boolean;
  /** splits_metric (km splits) — propio de Run. */
  showSplitsKm: boolean;
  /** best_efforts (PRs por distancia) — propio de Run. */
  showBestEfforts: boolean;
  /** laps del dispositivo — útil sobre todo en Ride y Swim. */
  showLaps: boolean;
  /** Sección específica de natación (largos + SWOLF). */
  showSwimLengths: boolean;
  /** ¿La velocidad máxima como tile? Sí salvo en Swim. */
  showMaxSpeed: boolean;
}

/**
 * Resuelve la configuración de presentación a partir del sport_type
 * que devuelve Strava (`Run`, `TrailRun`, `Ride`, `EBikeRide`, `Swim`...).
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
      // Piscina: sin mapa. Las aguas abiertas SÍ traen GPS y se detectan a nivel
      // de página con `isOpenWaterSwim()` (lib/strava/swim.ts) — ahí se activa el
      // mapa y la vista de métricas GPS en lugar de la tabla de largos.
      showMap: false,
      showSplitsKm: false,
      showBestEfforts: false,
      showLaps: true,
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
      showMap: true,
      showSplitsKm: false, // ciclismo prefiere laps a splits por km
      showBestEfforts: false,
      showLaps: true,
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
      showMap: !isVirtual,
      showSplitsKm: true,
      showBestEfforts: sport_type === "Run", // mejores tiempos solo Run "puro"
      showLaps: true,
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
    showMap: true,
    showSplitsKm: false,
    showBestEfforts: false,
    showLaps: true,
    showSwimLengths: false,
    showMaxSpeed: true,
  };
}
