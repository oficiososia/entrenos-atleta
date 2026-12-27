/**
 * MULTIDEPORTE (27-dic-2026): un triatlón se guarda como una actividad por
 * deporte (así cada una tiene su carga, sus zonas y su sesión del plan) y se
 * ENSEÑA junto. No hay columna que las una: se reconocen porque van una detrás
 * de otra, de deporte distinto y con poco tiempo entre medias. Vale igual para
 * lo subido a mano y para lo que trae intervals.icu.
 *
 * Las transiciones no son una actividad: son el hueco entre dos deportes.
 *
 * Funciones puras, sin nada del servidor: también las usa la hoja de subir.
 */
import { sportToDiscipline } from "./discipline";
import type { DisciplineCode } from "@/lib/design/tokens";

/** Entre un deporte y el siguiente: una transición larga de verdad, o un entreno de transición. */
const HUECO_MAXIMO_S = 15 * 60;
/** Los relojes cierran un deporte y abren otro con segundos de solape. */
const SOLAPE_MAXIMO_S = 60;

export interface TramoDeMultideporte {
  sport_type: string | null;
  start_date_local: string;
  moving_time_s: number | null;
  elapsed_time_s?: number | null;
  sin_hora?: boolean;
}

export interface Multideporte<T> {
  nombre: string;
  /** En orden: el primero que se hizo, primero. */
  tramos: T[];
  /** Lo que pasó entre cada tramo y el siguiente, en segundos (uno menos que tramos). */
  transiciones: number[];
  /** De la salida a la meta, transiciones incluidas. */
  total_s: number;
}

const inicioS = (a: TramoDeMultideporte) => Date.parse(`${a.start_date_local.slice(0, 19)}Z`) / 1000;
const duracionS = (a: TramoDeMultideporte) => a.elapsed_time_s || a.moving_time_s || 0;

/** «Triatlón», «Duatlón» o los deportes que son («Bici y carrera»). */
export function nombreDeMultideporte(disciplinas: readonly DisciplineCode[]): string {
  const distintas = new Set(disciplinas);
  if (distintas.size === 3) return "Triatlón";
  if (disciplinas.join() === "carrera,ciclismo,carrera") return "Duatlón";
  const nombres: Partial<Record<DisciplineCode, string>> = { natacion: "natación", ciclismo: "bici", carrera: "carrera" };
  const texto = [...distintas].map((d) => nombres[d] ?? d).join(" y ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Los multideportes que hay entre estas actividades (de cualquier orden y de cualquier día). */
export function multideportesDe<T extends TramoDeMultideporte>(actividades: readonly T[]): Multideporte<T>[] {
  const enOrden = actividades
    .flatMap((a) => {
      const disciplina = a.sin_hora ? null : sportToDiscipline(a.sport_type);
      const inicio = inicioS(a);
      const nada = disciplina !== "natacion" && disciplina !== "ciclismo" && disciplina !== "carrera";
      return nada || !Number.isFinite(inicio) || duracionS(a) <= 0 ? [] : [{ a, disciplina, inicio, fin: inicio + duracionS(a) }];
    })
    .sort((x, y) => x.inicio - y.inicio);

  const grupos: Multideporte<T>[] = [];
  let actual: typeof enOrden = [];
  const cerrar = () => {
    if (actual.length > 1) {
      grupos.push({
        nombre: nombreDeMultideporte(actual.map((x) => x.disciplina)),
        tramos: actual.map((x) => x.a),
        transiciones: actual.slice(1).map((x, i) => Math.max(0, Math.round(x.inicio - actual[i].fin))),
        total_s: Math.round(actual[actual.length - 1].fin - actual[0].inicio),
      });
    }
    actual = [];
  };
  for (const x of enOrden) {
    const previo = actual[actual.length - 1];
    const hueco = previo ? x.inicio - previo.fin : 0;
    if (previo && (hueco > HUECO_MAXIMO_S || hueco < -SOLAPE_MAXIMO_S || x.disciplina === previo.disciplina)) cerrar();
    actual.push(x);
  }
  cerrar();
  return grupos;
}
