import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

import { metrosEnZona } from "./exigencia";

/**
 * Cuántos metros ocupa la sesión ENTERA sobre el terreno.
 *
 * Es lo que hay que pedirle al generador de rutas: un bucle de esta longitud
 * y el atleta sale de casa, hace su entreno y vuelve a casa. Ni una vuelta de
 * más para completar la distancia, ni quedarse corto y terminar dando vueltas
 * a la manzana.
 *
 * No vale `computePlannedTotals` de `lib/workouts/totals.ts`: ese suma los
 * metros de los pasos que vienen EN METROS y deja la duración aparte, así que
 * una sesión prescrita en minutos —la mayoría— le sale con 0 m. Aquí se
 * convierte cada paso con el ritmo de SU zona.
 */

export type DistanciaObjetivo = {
  metros: number;
  /** De dónde salen los metros, para poder decírselo al atleta. */
  origen: "distancia" | "tiempo" | "mixto";
  /** Segundos que no se pudieron convertir. Si es >0, la cifra se queda corta. */
  segundosSinConvertir: number;
};

/**
 * Zona con la que se cuentan los descansos.
 *
 * Un descanso entre series no es estar parado: casi siempre es trote suave, y
 * esos metros CUENTAN para la longitud de la ruta. Si se contaran como cero, el
 * bucle saldría corto y el atleta terminaría el entreno lejos de casa.
 *
 * Se prefiere quedarse largo antes que corto: sobrar 500 m es dar un rodeo;
 * faltar 500 m es no poder terminar la sesión donde has aparcado.
 */
const ZONA_DESCANSO = "Z1";

type Acumulado = { metros: number; deDistancia: boolean; deTiempo: boolean; sinConvertir: number };

function recorrer(
  pasos: Step[],
  reps: number,
  zonas: readonly ZoneRange[],
  acc: Acumulado,
): void {
  for (const paso of pasos) {
    if (paso.type === "repeat") {
      recorrer(paso.children ?? [], reps * (paso.reps ?? 1), zonas, acc);
      continue;
    }

    // Las rampas no declaran distancia ni duración en este modelo, así que no
    // suman: lo dice `totals.ts` y aquí se respeta igual.
    if (paso.type !== "interval" && paso.type !== "rest") continue;

    const veces = reps * (paso.reps ?? 1);

    if (paso.distance_m != null) {
      acc.metros += paso.distance_m * veces;
      acc.deDistancia = true;
      continue;
    }

    if (paso.duration_s == null) continue;

    const zona = paso.type === "rest" ? ZONA_DESCANSO : (paso.target?.zone ?? ZONA_DESCANSO);
    const metros = metrosEnZona(paso.duration_s, zona, zonas);

    if (metros === null) {
      // Sin ritmo para esa zona no se inventa una velocidad: se cuenta el
      // tiempo perdido y se avisa arriba de que la cifra se queda corta.
      acc.sinConvertir += paso.duration_s * veces;
      continue;
    }

    acc.metros += metros * veces;
    acc.deTiempo = true;
  }
}

export function distanciaObjetivo(
  estructura: WorkoutStructure | null,
  zonasDeRitmo: readonly ZoneRange[],
): DistanciaObjetivo | null {
  if (!estructura?.steps?.length) return null;

  const acc: Acumulado = { metros: 0, deDistancia: false, deTiempo: false, sinConvertir: 0 };
  recorrer(estructura.steps, 1, zonasDeRitmo, acc);

  if (acc.metros <= 0) return null;

  return {
    metros: acc.metros,
    origen:
      acc.deDistancia && acc.deTiempo ? "mixto" : acc.deDistancia ? "distancia" : "tiempo",
    segundosSinConvertir: acc.sinConvertir,
  };
}
