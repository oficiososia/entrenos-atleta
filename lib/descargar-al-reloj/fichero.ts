import "server-only";

/**
 * fichero.ts — Una sesión del atleta + sus umbrales → el fichero que se baja
 * (.FIT o .ZWO), con nombre y tipo. Lo sirve `app/api/reloj/[id]/route.ts`.
 * Cada formato sale del MISMO árbol de pasos (`structure.steps`): el .ZWO con
 * el generador del entrenador (`lib/workouts/zwo.ts`, espejo) y el .FIT con
 * `pasos-del-fit.ts` + `fit.ts`.
 */
import type { WorkoutStructure } from "@/lib/workouts/structure";
import { buildZwo, zwoFilename } from "@/lib/workouts/zwo";
import { definicionesDelAtleta } from "@/lib/workouts/zonas-del-zwo";

import { formatosParaElReloj, type FormatoDelReloj } from "./disponible";
import { escribirFit, type DeporteFit } from "./fit";
import type { UmbralesDelReloj } from "./objetivos";
import { pasosDelFit } from "./pasos-del-fit";

export interface FicheroDelReloj {
  nombre: string;
  tipoMime: string;
  bytes: Uint8Array;
}

const DEPORTE: Record<"natacion" | "ciclismo" | "carrera", DeporteFit> = {
  natacion: "swimming",
  ciclismo: "cycling",
  carrera: "running",
};

export function ficheroDelReloj(input: {
  formato: FormatoDelReloj;
  titulo: string;
  fecha: string;
  descripcion: string;
  discipline_code: "natacion" | "ciclismo" | "carrera" | null;
  structure: WorkoutStructure | null;
  strength: readonly unknown[];
  umbrales: UmbralesDelReloj;
  ahora?: Date;
}): FicheroDelReloj | null {
  const disp = formatosParaElReloj(input);
  if (!disp.ok || !disp.formatos.includes(input.formato)) return null;
  const d = input.discipline_code!;
  const steps = input.structure!.steps;
  const base = zwoFilename(`${input.fecha} ${input.titulo}`).replace(/\.zwo$/, "");

  if (input.formato === "zwo") {
    const r = buildZwo({
      name: input.titulo,
      description: input.descripcion,
      discipline: d,
      steps,
      definitions: definicionesDelAtleta(input.umbrales.zonas.ciclismo ?? [], input.umbrales.ftpWatts),
    });
    if (!r.ok) return null;
    return { nombre: `${base}.zwo`, tipoMime: "application/xml; charset=utf-8", bytes: new TextEncoder().encode(r.xml) };
  }

  const pasos = pasosDelFit(steps, d, input.umbrales);
  if (pasos.length === 0) return null;
  return {
    nombre: `${base}.fit`,
    tipoMime: "application/vnd.ant.fit",
    bytes: escribirFit({
      nombre: input.titulo,
      deporte: DEPORTE[d],
      pasos,
      piscinaM: input.structure!.pool_length_m ?? null,
      ahora: input.ahora,
    }),
  };
}
