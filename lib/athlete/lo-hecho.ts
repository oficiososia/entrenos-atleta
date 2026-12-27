/**
 * lo-hecho.ts — LO QUE EL ATLETA HA HECHO, leído de las actividades crudas de
 * una ventana (27-dic-2026). PURO; lo prueba `lo-hecho.test.ts`.
 *
 * «Hoy» leía las actividades solo si la semana tenía sesiones, y solo para
 * casarlas: quien había salido por su cuenta veía «Descanso». Ahora «Hoy» y la
 * semana leen la ventana UNA vez (`fetchVentanaOrThrow`, `queries.ts`) y de
 * esa lectura sale todo:
 *   · lo de un día que la pantalla no cuenta ya en una sesión
 *     (`actividadesSinContar`);
 *   · el tramo del que tenemos datos (`tramoDeLaVentana`), sin las cuatro
 *     lecturas de `tramoConDatos` siempre que la ventana baste para saberlo;
 *   · la comparación con las cuatro semanas anteriores
 *     (`mediaDeLasAnteriores`).
 */
import type { TramoConDatos } from "@/lib/actividades/hecho-del-dia";

import { sumarDias } from "./vista-del-calendario";

/** Lo mínimo de una actividad para contarla: cuándo y cuánto. */
export interface ActividadContada {
  id: string;
  start_date_local: string;
  moving_time_s: number | null;
}

/** El día de una actividad, por el reloj del atleta (`start_date_local`). */
export const diaDe = (a: Pick<ActividadContada, "start_date_local">): string => a.start_date_local.slice(0, 10);

/** De una sesión, lo que hace falta para saber qué actividad la cuenta. */
export interface SesionConActividades {
  scheduled_date: string;
  status: string;
  actividades_emparejadas: ReadonlyArray<{ activity: { id: string } }>;
}

/**
 * Las actividades de `fecha` que ninguna sesión de ese día está enseñando, por
 * hora. Una sesión enseña la PRIMERA de sus actividades; las demás (el
 * calentamiento grabado aparte), la de una sesión de otro día hecha hoy y la
 * de una sesión omitida también se hicieron, y salen.
 */
export function actividadesSinContar<A extends ActividadContada>(
  fecha: string,
  actividades: readonly A[],
  sesiones: readonly SesionConActividades[],
): A[] {
  const contadas = new Set(
    sesiones
      .filter((s) => s.scheduled_date === fecha && s.status !== "skipped")
      .flatMap((s) => s.actividades_emparejadas.slice(0, 1).map((m) => m.activity.id)),
  );
  return actividades
    .filter((a) => diaDe(a) === fecha && !contadas.has(a.id))
    .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
}

/**
 * El tramo con datos (`hayDatoDelDia`) sacado de la ventana leída, o
 * `"no-se-sabe"` si no basta y hay que preguntar a la base.
 *
 * Solo se juzgan los días entre `desde` y `hasta` (los de las sesiones ya
 * pasadas), así que de los extremos reales solo importa a qué lado caen:
 *   · hay una actividad en `desde` o antes → la primera no estorba;
 *   · hay una en `hasta` o después, o la ventana llega hasta hoy → la última
 *     se conoce;
 *   · ninguna en una ventana que llega hasta hoy → lo último es anterior a
 *     todos los días que se juzgan: es como no tener datos.
 */
export function tramoDeLaVentana(
  actividades: readonly ActividadContada[],
  { desde, hasta, llegaHastaHoy }: { desde: string; hasta: string; llegaHastaHoy: boolean },
): TramoConDatos | null | "no-se-sabe" {
  if (actividades.length === 0) return llegaHastaHoy ? null : "no-se-sabe";
  let primera = diaDe(actividades[0]!);
  let ultima = primera;
  for (const a of actividades) {
    const d = diaDe(a);
    if (d < primera) primera = d;
    if (d > ultima) ultima = d;
  }
  if (primera > desde) return "no-se-sabe";
  if (!llegaHastaHoy && ultima < hasta) return "no-se-sabe";
  return { primera, ultima };
}

/* ───────────────────────────────  Con las cuatro semanas anteriores */

/** Cuántas semanas atrás se mira. */
export const SEMANAS_ANTERIORES = 4;
/** Con menos semanas con actividades no hay media que valga. */
const MINIMO_DE_SEMANAS = 2;

export interface MediaDeLasAnteriores {
  /** Segundos de media por semana. */
  segundos: number;
  /** De cuántas semanas sale (de 2 a 4: las que tienen alguna actividad). */
  semanas: number;
  /** Hasta qué día de la semana se ha contado: `false` = la semana entera. */
  hastaElMismoDia: boolean;
}

/**
 * La media de tiempo de las cuatro semanas anteriores a la de `lunes`. En la
 * semana en curso, cada una se cuenta HASTA EL MISMO DÍA (un martes no se
 * compara con siete días). Una semana sin ninguna actividad no entra: no se
 * sabe si descansó o si no llegó nada, y contarla como cero bajaría la media.
 */
export function mediaDeLasAnteriores(
  actividades: readonly ActividadContada[],
  lunes: string,
  hoy: string,
): MediaDeLasAnteriores | null {
  const domingo = sumarDias(lunes, 6);
  const enCurso = lunes <= hoy && hoy < domingo;
  let total = 0;
  let semanas = 0;
  for (let i = 1; i <= SEMANAS_ANTERIORES; i++) {
    const l = sumarDias(lunes, -7 * i);
    const d = sumarDias(l, 6);
    const tope = enCurso ? sumarDias(hoy, -7 * i) : d;
    const suyas = actividades.filter((a) => diaDe(a) >= l && diaDe(a) <= d);
    if (suyas.length === 0) continue;
    semanas += 1;
    for (const a of suyas) if (diaDe(a) <= tope && a.moving_time_s && a.moving_time_s > 0) total += a.moving_time_s;
  }
  if (semanas < MINIMO_DE_SEMANAS) return null;
  return { segundos: total / semanas, semanas, hastaElMismoDia: enCurso };
}
