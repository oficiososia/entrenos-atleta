/**
 * Las cuentas de la tarjeta «Tu sesión» de «Hoy» (dirección A, 23-dic-2026),
 * aparte para probarlas sin pintar: qué dureza dice el chip, qué horario va
 * en la cabecera y qué cifras lleva un encadenado. Nada de esto consulta: todo
 * sale de la asignación que ya trae `loadHoy`.
 */
import { cifraDeDuracion, type CifraDeSesion } from "@/lib/workouts/cifras-de-la-sesion";
import type { Step, WorkoutStructure } from "@/lib/workouts/structure";

/* ───────────────────────────────────────────────────────────────  Dureza */

export type Dureza = "suave" | "media" | "dura";

/**
 * La dureza del chip, por TSS por hora (lo que mide la intensidad, no lo
 * larga que es): una hora a umbral son 100 TSS. Por debajo de 50 la hora es
 * rodaje (Z1-Z2), de 50 a 75 tempo, y por encima hay series de verdad.
 * Sin TSS o sin duración no se dice nada: mejor que un chip inventado.
 */
export function durezaDeLaSesion({ tss, duracionS }: { tss: number | null; duracionS: number | null }): Dureza | null {
  if (tss == null || tss <= 0 || duracionS == null || duracionS < 600) return null;
  const porHora = tss / (duracionS / 3600);
  if (porHora < 50) return "suave";
  if (porHora <= 75) return "media";
  return "dura";
}

/** El texto y la zona cuyo color lleva el chip (el color dice cuánto aprieta). */
export const CHIP_DE_DUREZA: Record<Dureza, { texto: string; zona: 2 | 3 | 5 }> = {
  suave: { texto: "Suave", zona: 2 },
  media: { texto: "Media", zona: 3 },
  dura: { texto: "Dura", zona: 5 },
};

/* ──────────────────────────────────────────────────────────────  Horario */

/** «08:05:00» o «8:05» → minutos desde medianoche; `null` si no se lee. */
export function minutosDeLaHora(hora: string | null | undefined): number | null {
  if (!hora) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hora.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

const dosCifras = (n: number) => String(n).padStart(2, "0");
const textoDeMinutos = (m: number) => `${dosCifras(Math.floor(m / 60) % 24)}:${dosCifras(m % 60)}`;

/**
 * El horario de la cabecera: «10:00 a 12:15» con hora y duración, «10:00»
 * solo con hora, y `null` sin hora (no se inventa una).
 */
export function horarioDeLaSesion(hora: string | null | undefined, duracionS: number | null | undefined): string | null {
  const inicio = minutosDeLaHora(hora);
  if (inicio == null) return null;
  if (duracionS == null || duracionS <= 0) return textoDeMinutos(inicio);
  const fin = inicio + Math.round(duracionS / 60);
  return `${textoDeMinutos(inicio)} a ${textoDeMinutos(fin)}`;
}

/* ───────────────────────────────────────────────────────────  Encadenado */

export interface TramoDelEncadenado {
  disciplina: "ciclismo" | "carrera" | "natacion";
  duracionS: number | null;
  tss: number | null;
  hora: string | null;
}

const NOMBRE_DEL_TRAMO: Record<TramoDelEncadenado["disciplina"], string> = {
  natacion: "Nado",
  ciclismo: "Bici",
  carrera: "Carrera",
};

/**
 * Las tres cifras de un encadenado: el total y lo que dura cada tramo. Sumar
 * kilómetros de bici y de carrera no dice nada; el tiempo, sí. Si falta la
 * duración de un tramo, el total no se da (sería mentira) y va el TSS sumado.
 */
export function cifrasDelEncadenado(tramos: readonly TramoDelEncadenado[]): CifraDeSesion[] {
  const out: CifraDeSesion[] = [];
  const duraciones = tramos.map((t) => t.duracionS ?? 0);
  const todasConDuracion = duraciones.every((d) => d > 0);
  if (todasConDuracion) {
    out.push({ ...cifraDeDuracion(duraciones.reduce((a, b) => a + b, 0)), etiqueta: "total" });
  } else {
    const tss = tramos.reduce((a, t) => a + (t.tss ?? 0), 0);
    if (tss > 0) out.push({ valor: String(Math.round(tss)), unidad: "TSS", etiqueta: "carga" });
  }
  for (const t of tramos) {
    if (out.length >= 3) break;
    if (t.duracionS && t.duracionS > 0) {
      out.push({ ...cifraDeDuracion(t.duracionS), etiqueta: NOMBRE_DEL_TRAMO[t.disciplina].toLowerCase() });
    }
  }
  return out;
}

/** «Bici y carrera» / «Nado, bici y carrera»: lo que se lee junto a «Encadenado». */
export function nombreDelEncadenado(tramos: readonly Pick<TramoDelEncadenado, "disciplina">[]): string {
  const nombres = tramos.map((t, i) => (i === 0 ? NOMBRE_DEL_TRAMO[t.disciplina] : NOMBRE_DEL_TRAMO[t.disciplina].toLowerCase()));
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/**
 * El horario del encadenado: de la hora del primer tramo al final del último
 * (sumando lo que dura cada uno). Sin hora del primero, `null`.
 */
export function horarioDelEncadenado(tramos: readonly TramoDelEncadenado[]): string | null {
  if (tramos.length === 0) return null;
  const total = tramos.reduce((a, t) => a + (t.duracionS ?? 0), 0);
  const todas = tramos.every((t) => (t.duracionS ?? 0) > 0);
  return horarioDeLaSesion(tramos[0].hora, todas ? total : null);
}

/* ─────────────────────────────────────────────────────────  Etiquetas */

/** «duración» → «Duración»: debajo de cada cifra, con mayúscula como en iOS. */
export function conMayuscula(texto: string): string {
  return texto ? texto[0].toLocaleUpperCase("es") + texto.slice(1) : texto;
}

/* ─────────────────────────────────────────────────────  La serie principal */

/** «8 min», «45 s», «1 min 30 s», «1 h 15 min», «400 m», «1,5 km». */
export function medidaDelPaso(p: Pick<Step, "duration_s" | "distance_m">): string | null {
  if (p.distance_m != null && p.distance_m > 0) {
    return p.distance_m >= 1000
      ? `${(p.distance_m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} km`
      : `${Math.round(p.distance_m)} m`;
  }
  const s = p.duration_s;
  if (s == null || s <= 0) return null;
  if (s < 60) return `${Math.round(s)} s`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const r = Math.round(s % 60);
    return r ? `${m} min ${r} s` : `${m} min`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}

function zonaDe(p: Step): number | null {
  const z = p.target?.zone;
  const n = z ? Number(/^Z(\d)/i.exec(z)?.[1]) : NaN;
  return Number.isFinite(n) ? n : null;
}

function esTrabajo(p: Step): boolean {
  return p.type === "interval" && zonaDe(p) != null;
}

function mismoPaso(a: Step, b: Step): boolean {
  return a.type === b.type && a.duration_s === b.duration_s && a.distance_m === b.distance_m && a.target?.zone === b.target?.zone;
}

interface Serie {
  reps: number;
  trabajo: Step;
  recuperacion: Step | null;
}

function texto({ reps, trabajo, recuperacion }: Serie): string | null {
  const medida = medidaDelPaso(trabajo);
  if (!medida) return null;
  const rec = recuperacion ? medidaDelPaso(recuperacion) : null;
  return `${reps} × ${medida} en Z${zonaDe(trabajo)}${rec ? ` · rec. ${rec}` : ""}`;
}

/** Tiempo (o distancia, como desempate) que pesa una serie: para elegir la principal. */
function peso({ reps, trabajo }: Serie): number {
  return reps * ((trabajo.duration_s ?? 0) + (trabajo.distance_m ?? 0) / 1000);
}

/**
 * Las series de una lista de pasos: los `repeat` del entrenador y también las
 * repeticiones escritas en plano (trabajo, recuperación, trabajo… con el
 * mismo trabajo y la misma recuperación), que es como llegan muchas.
 */
function seriesDe(pasos: readonly Step[]): Serie[] {
  const out: Serie[] = [];
  for (const p of pasos) {
    if (p.type === "repeat" && (p.reps ?? 0) >= 2 && p.children?.length) {
      const trabajo = p.children.find(esTrabajo);
      if (!trabajo) continue;
      const i = p.children.indexOf(trabajo);
      const siguiente = p.children[i + 1] ?? null;
      const recuperacion =
        siguiente && (siguiente.type === "rest" || (esTrabajo(siguiente) && (zonaDe(siguiente) ?? 9) < (zonaDe(trabajo) ?? 0)))
          ? siguiente
          : null;
      out.push({ reps: p.reps!, trabajo, recuperacion });
    }
  }
  // En plano: A B A B … A (la última recuperación puede faltar).
  for (let i = 0; i < pasos.length; i++) {
    const a = pasos[i];
    const b = pasos[i + 1];
    if (!esTrabajo(a) || !b || b.type === "repeat") continue;
    if (!(b.type === "rest" || (esTrabajo(b) && (zonaDe(b) ?? 9) < (zonaDe(a) ?? 0)))) continue;
    let reps = 1;
    let j = i + 2;
    while (pasos[j] && mismoPaso(pasos[j], a)) {
      reps += 1;
      if (pasos[j + 1] && mismoPaso(pasos[j + 1], b)) j += 2;
      else {
        j += 1;
        break;
      }
    }
    if (reps >= 2) {
      out.push({ reps, trabajo: a, recuperacion: b });
      i = j - 1;
    }
  }
  return out;
}

/**
 * La serie principal en una línea, como la diría el entrenador: «4 × 8 min en
 * Z4 · rec. 4 min». La de más trabajo si hay varias. `null` si la sesión no
 * tiene ninguna serie repetida (un rodaje continuo): entonces la tarjeta pone
 * la lista de pasos tal cual.
 */
export function resumenDeLaSerie(estructura: WorkoutStructure | null | undefined): string | null {
  const pasos = estructura?.steps;
  if (!pasos?.length) return null;
  const series = seriesDe(pasos);
  if (series.length === 0) return null;
  const principal = series.reduce((a, b) => (peso(b) > peso(a) ? b : a));
  return texto(principal);
}
