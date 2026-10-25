/**
 * hecho-del-dia.ts — QUÉ SE HIZO de lo planificado cuando la base no lo ha
 * emparejado, y cuándo NO SE SABE. PURO; lo prueba `hecho-del-dia.test.ts`.
 *
 * Por qué (25-oct): en «Hoy» de Gonzalo salía «0/13 hechos · 0 entrenos · 0s»
 * y todas las barras en rojo. Dos causas:
 *
 *  1. Lo que entrenó llegó por TrainingPeaks (la importación), y TrainingPeaks
 *     NO se empareja con el plan en la base (`lib/actividades/emparejar.ts`:
 *     solo intervals.icu tiene `auto_match_intervals_activity`). Su carrera,
 *     su natación y su fuerza del lunes estaban en la base, sueltas.
 *     → `casarSueltasDelDia`: una actividad suelta del MISMO DÍA y del MISMO
 *     DEPORTE que una sesión sin emparejar es esa sesión hecha. Cada actividad
 *     sirve para una sola sesión, y una sesión sin deporte conocido (un Libre
 *     escrito a mano) no se casa con nada: no se adivina.
 *
 *  2. Después del día 20 no había NINGUNA actividad suya de ninguna fuente (la
 *     importación de TP acabó ahí e intervals.icu aún no le trae nada), y la
 *     app pintaba cada sesión como «No realizado» en rojo. No lo sabemos: no
 *     es lo mismo «no lo hizo» que «no nos ha llegado nada».
 *     → `hayDatoDelDia`: solo se juzga «no realizado» un día del que SÍ
 *     tenemos datos (entre su primera y su última actividad). Si no, la
 *     sesión pasada queda «Sin datos», en gris, ni hecha ni fallada, y él
 *     puede marcarla. Lo mismo ANTES de su primera actividad: su histórico
 *     anterior al emparejado no está aquí.
 *
 * Lo usan las dos lecturas de asignaciones (`lib/athlete/queries.ts` y
 * `lib/athlete/calendar.ts`).
 */

import type { DisciplineCode } from "@/lib/workouts/stringify";

export interface SesionSinEmparejar {
  id: string;
  fecha: string;
  disciplina: DisciplineCode | null;
  esFuerza: boolean;
}

export interface ActividadSuelta {
  id: string;
  fecha: string;
  disciplina: DisciplineCode | null;
  esFuerza: boolean;
}

/** id de sesión → id de actividad suelta que la cumple. Greedy, en el orden dado. */
export function casarSueltasDelDia(
  sesiones: readonly SesionSinEmparejar[],
  sueltas: readonly ActividadSuelta[],
): Map<string, string> {
  const usadas = new Set<string>();
  const out = new Map<string, string>();
  for (const s of sesiones) {
    if (!s.disciplina && !s.esFuerza) continue;
    const a = sueltas.find(
      (x) =>
        !usadas.has(x.id) &&
        x.fecha === s.fecha &&
        (s.esFuerza ? x.esFuerza : x.disciplina === s.disciplina),
    );
    if (!a) continue;
    usadas.add(a.id);
    out.set(s.id, a.id);
  }
  return out;
}

/** El tramo de días del que tenemos datos suyos: su primera y su última actividad (de cualquier fuente). */
export interface TramoConDatos {
  primera: string;
  ultima: string;
}

/**
 * ¿Tenemos datos de ese día? Solo si cae DENTRO del tramo con datos: desde su
 * primera actividad hasta la última. Dentro, su fuente estaba viva y una
 * sesión sin actividad es una sesión no hecha; fuera, no lo sabemos:
 *  · ANTES de la primera: lo que hizo antes de enlazar su reloj (o de que le
 *    importaran TrainingPeaks) no está aquí — Garmin no trae lo anterior al
 *    emparejado. A Gonzalo le salía en rojo lo que sí completó en TP.
 *  · DESPUÉS de la última: no nos ha llegado nada todavía (la importación
 *    acabó, o intervals.icu aún no le trae nada).
 * `null` = no tiene ninguna actividad: no se juzga ningún día.
 */
export function hayDatoDelDia(fecha: string, tramo: TramoConDatos | null): boolean {
  if (!tramo) return false;
  return fecha >= tramo.primera.slice(0, 10) && fecha <= tramo.ultima.slice(0, 10);
}
