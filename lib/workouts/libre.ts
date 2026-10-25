/**
 * libre.ts — cómo se le ENSEÑA al atleta un entreno «Libre»: una asignación sin
 * entreno del catálogo ni sesión, solo texto (`custom_description`) y, si el
 * entrenador la importó de TrainingPeaks, su duración y su distancia
 * planificadas (`planned_duration_s`, `planned_distance_m`).
 *
 * Por qué (25-oct): los 194 Libres importados de TrainingPeaks salían en la app
 * del atleta como «Entreno» con «Tiempo objetivo —», sin icono de su deporte y
 * con la cabecera pegada al texto. Su duración y su distancia estaban en la
 * fila: nadie las leía, porque los totales solo salían de `structure`.
 *
 * Lo que devuelve:
 *  - `discipline`: la de su primera línea (`disciplinaDelLibre`, la regla
 *    estricta del entrenador: sin etiqueta, `null`). La fuerza no es una
 *    disciplina de resistencia → `null` y `esFuerza`.
 *  - `title`: la primera línea tal cual si es una cabecera («Ciclismo ·
 *    RODILLO»); si no, el nombre de su deporte o «Entreno».
 *  - `description`: el resto del texto, con sus saltos de línea.
 *  - `planned`: duración y distancia planificadas; `null` si no hay ninguna.
 *
 * Lo usan las DOS lecturas de asignaciones (`lib/athlete/queries.ts` — Hoy y
 * el día — y `lib/athlete/calendar.ts` — el calendario), para que el mismo
 * Libre se vea igual en todas. PURO; lo prueba `libre.test.ts`.
 */

import { disciplinaDelLibre } from "@/lib/workouts/disciplina-del-libre";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import type { PlannedTotals } from "@/lib/workouts/totals";

export interface LibreLeido {
  discipline: DisciplineCode | null;
  esFuerza: boolean;
  title: string;
  description: string;
  planned: PlannedTotals | null;
}

const NOMBRE: Record<DisciplineCode, string> = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
};

function positivo(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** Duración y distancia planificadas de la fila; `null` si las dos faltan. */
export function plannedDeLaFila(fila: {
  planned_duration_s?: number | string | null;
  planned_distance_m?: number | string | null;
}): PlannedTotals | null {
  const duration_s = positivo(fila.planned_duration_s);
  const distance_m = positivo(fila.planned_distance_m);
  return duration_s > 0 || distance_m > 0 ? { duration_s, distance_m } : null;
}

export function leerLibre(fila: {
  custom_description: string | null;
  planned_duration_s?: number | string | null;
  planned_distance_m?: number | string | null;
}): LibreLeido {
  const texto = (fila.custom_description ?? "").replace(/\r\n/g, "\n").trim();
  const deporte = disciplinaDelLibre(texto);
  const esFuerza = deporte === "gimnasio";
  const discipline = deporte && deporte !== "gimnasio" ? deporte : null;
  const planned = plannedDeLaFila(fila);

  if (deporte) {
    const [primera, ...resto] = texto.split("\n");
    return {
      discipline,
      esFuerza,
      title: primera.trim(),
      description: resto.join("\n").trim(),
      planned,
    };
  }
  return { discipline: null, esFuerza: false, title: "Entreno", description: texto, planned };
}

/** El título de una asignación que no es Libre y no trae nombre de sesión. */
export function tituloPorDeporte(discipline: DisciplineCode | null, esFuerza = false): string {
  return discipline ? NOMBRE[discipline] : esFuerza ? "Fuerza" : "Entreno";
}
