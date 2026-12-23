/**
 * Las cuentas de la tarjeta «Tu sesión» de «Hoy» (dirección A, 23-dic-2026),
 * aparte para probarlas sin pintar: qué dureza dice el chip, qué horario va
 * en la cabecera y qué cifras lleva un encadenado. Nada de esto consulta: todo
 * sale de la asignación que ya trae `loadHoy`.
 */
import { cifraDeDuracion, type CifraDeSesion } from "@/lib/workouts/cifras-de-la-sesion";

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
