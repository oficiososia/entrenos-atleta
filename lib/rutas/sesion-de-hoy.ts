import { parseWorkoutDescription } from "@/lib/workouts/parser";
import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { distanciaObjetivo, type DistanciaObjetivo } from "./distancia-sesion";
import { exigenciaPrincipal, type Exigencia } from "./exigencia";

/**
 * Lo que la sesión de HOY le pide al terreno, para rellenar «Al aire libre»
 * sin que el atleta escriba nada: la distancia de la ruta y la serie que
 * decide los tramos, y, si algo no se puede medir, por qué.
 *
 * De dónde sale cada cosa, en orden:
 *  1. La estructura del entreno. Si es un «Libre» (texto sin estructura), se
 *     lee el texto con el mismo lector de siempre (`parseWorkoutDescription`).
 *  2. La distancia planificada de la fila (`planned_distance_m`), si la
 *     estructura no da metros: una salida de bici escrita «2 h · 60 km».
 *
 * En bici las zonas van en vatios: lo prescrito en minutos no se pasa a metros
 * (ver `distancia-sesion.ts`), y eso se dice en vez de callarlo.
 *
 * Lo llama `app/(app)/donde-entrenar/page.tsx`; lo prueba `sesion-de-hoy.test.ts`.
 */

export type LoDeHoy = {
  objetivo: DistanciaObjetivo | null;
  exigencia: Exigencia | null;
  /** Lo que no se ha podido medir, dicho al atleta. */
  aviso: string | null;
};

const ZONAS_DE_SERIE = /^Z[3-8]$/i;

/** ¿Hay series de Z3 para arriba prescritas en tiempo? Son las que piden tramo. */
function haySeriesEnMinutos(pasos: readonly Step[]): boolean {
  return pasos.some((p) =>
    p.type === "repeat"
      ? haySeriesEnMinutos(p.children ?? [])
      : p.type === "interval" &&
        p.duration_s != null &&
        p.distance_m == null &&
        ZONAS_DE_SERIE.test(p.target?.zone ?? ""),
  );
}

export function loQuePideLaSesion(sesion: {
  deporte: "carrera" | "bici";
  estructura: WorkoutStructure | null;
  /** El texto de la sesión: se lee solo si no hay estructura. */
  descripcion: string;
  /** `planned.distance_m` de la asignación; 0 o null = no la hay. */
  distanciaPlanificadaM: number | null;
  /** Zonas de RITMO del atleta. En bici, vacías: las suyas van en vatios. */
  zonasDeRitmo: readonly ZoneRange[];
}): LoDeHoy {
  const { deporte, descripcion, distanciaPlanificadaM, zonasDeRitmo } = sesion;

  const estructura =
    sesion.estructura ??
    (descripcion.trim()
      ? parseWorkoutDescription(descripcion, deporte === "bici" ? "ciclismo" : "carrera").structure
      : null);

  let objetivo = distanciaObjetivo(estructura, zonasDeRitmo);
  if (!objetivo && distanciaPlanificadaM != null && distanciaPlanificadaM > 0) {
    objetivo = { metros: Math.round(distanciaPlanificadaM), origen: "distancia", segundosSinConvertir: 0 };
  }
  const exigencia = exigenciaPrincipal(estructura, zonasDeRitmo);

  let aviso: string | null = null;
  if (!objetivo && !exigencia) {
    aviso =
      deporte === "bici"
        ? "Tu sesión de hoy va en minutos y en bici tus zonas van en vatios: no se puede pasar a kilómetros. Escribe arriba la distancia que vas a hacer."
        : estructura?.steps?.length
          ? "Tu sesión de hoy no se puede medir: falta tu ritmo de umbral. Escribe arriba lo que vas a hacer."
          : "Tu sesión de hoy no trae distancias ni series que medir. Escribe arriba lo que vas a hacer.";
  } else if (deporte === "bici" && !exigencia && estructura && haySeriesEnMinutos(estructura.steps)) {
    aviso =
      "Tus series de hoy van en minutos: en bici no se pueden pasar a metros, así que no se buscan tramos. Si sabes cuánto miden, escríbelo arriba («4x2 km en subida»).";
  }

  return { objetivo, exigencia, aviso };
}
