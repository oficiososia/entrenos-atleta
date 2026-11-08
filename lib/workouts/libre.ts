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
 *    RODILLO»), salvo la fuerza, que es «Fuerza» a secas y su dosis pasa a la
 *    descripción; sin cabecera, «Entreno».
 *  - `description`: el resto del texto, con sus saltos de línea.
 *  - `planned`: duración y distancia planificadas; `null` si no hay ninguna.
 *
 * Lo usan las DOS lecturas de asignaciones (`lib/athlete/queries.ts` — Hoy y
 * el día — y `lib/athlete/calendar.ts` — el calendario), para que el mismo
 * Libre se vea igual en todas. PURO; lo prueba `libre.test.ts`.
 */

import {
  disciplinaDelLibre,
  ETIQUETA_DEL_LIBRE_DE_FUERZA,
  SEPARADOR_DE_CABECERA,
} from "@/lib/workouts/disciplina-del-libre";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { computePlannedTotals, type PlannedTotals } from "@/lib/workouts/totals";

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

/**
 * Lo planificado de una sesión: lo de su estructura y, si esta no sabe el
 * tiempo (sesión en metros: `computePlannedTotals` lo deja en 0), la duración
 * de la fila. La usan el calendario y Hoy (`lib/athlete/calendar.ts`,
 * `lib/athlete/queries.ts`).
 */
export function plannedConFila(
  structure: Parameters<typeof computePlannedTotals>[0],
  fila: { planned_duration_s?: number | string | null; planned_distance_m?: number | string | null },
): PlannedTotals | null {
  const deLaFila = plannedDeLaFila(fila);
  const t = computePlannedTotals(structure);
  if (!t) return deLaFila;
  return t.duration_s > 0 ? t : { ...t, duration_s: deLaFila?.duration_s ?? 0 };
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
    // La fuerza se titula «Fuerza» a secas (29-oct, a petición del atleta:
    // «Fuerza · 3 x 8 (20) ~65% 1RM. R:1m30» como título es feo): la dosis de
    // la cabecera baja a la primera línea de la descripción, que se lee en el día.
    if (esFuerza) {
      const corte = primera.indexOf(SEPARADOR_DE_CABECERA);
      const dosis = corte >= 0 ? primera.slice(corte + SEPARADOR_DE_CABECERA.length).trim() : "";
      return {
        discipline,
        esFuerza,
        title: ETIQUETA_DEL_LIBRE_DE_FUERZA,
        description: [dosis, resto.join("\n").trim()].filter((x) => x !== "").join("\n"),
        planned,
      };
    }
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
