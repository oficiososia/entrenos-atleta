/**
 * LA FICHA DE UNA SESIÓN PLANIFICADA: lo que se decide antes de pintar
 * (23-dic-2026, dirección A · Ficha).
 *
 *  · `entradasDelDia` / `entradaElegida`: el día puede traer varias sesiones.
 *    La pantalla enseña UNA ficha; con varias, un selector arriba. Una bici
 *    seguida de carrera (`tramosDeTransicion`) es UNA entrada: el encadenado.
 *  · `cifrasDeLaFicha` / `cifrasDelEncadenado`: las tres cifras de cabecera,
 *    según la disciplina. Solo lo que existe: sin dato, la cifra no sale. El
 *    IF del plan no se guarda; se deduce de dos cifras que sí
 *    (TSS = horas × IF² × 100) y solo si están las dos.
 *  · `accionPrincipal`: el botón de la barra de abajo.
 *
 * Puro (`ficha.test.ts`).
 */
import { formatosParaElReloj } from "@/lib/descargar-al-reloj/disponible";
import { tramosDeTransicion } from "@/lib/previsualizacion/previsualizacion";
import { cifraDeDuracion } from "@/lib/workouts/cifras-de-la-sesion";
import type { Step } from "@/lib/workouts/structure";

type Disciplina = "natacion" | "ciclismo" | "carrera";

/** Lo que la ficha necesita de una sesión (un `AthleteAssignment` lo cumple). */
export interface SesionDeFicha {
  id: string;
  scheduled_time: string | null;
  status: string;
  title: string;
  discipline_code: Disciplina | null;
  description: string;
  structure: { steps: Step[]; pool_length_m?: number } | null;
  strength: readonly { sets: number }[];
  bloques: unknown | null;
  planned: { duration_s?: number | null; distance_m?: number | null } | null;
  planned_tss: number | null;
  actividades_emparejadas: readonly { activity: { id: string | number } }[];
}

export interface CifraDeFicha {
  etiqueta: string;
  valor: string;
  /** «min», «km», «m»; null si la cifra no lleva unidad (TSS, IF) o es texto. */
  unidad: string | null;
  /** Una cifra que es una frase («Sin detallar»): se pinta más pequeña. */
  texto?: boolean;
}

/** «Jueves 24 de diciembre», de un día en ISO. */
export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(a!, m! - 1, d!)))
    .replace(",", "");
  return texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1);
}

/* ───────────────────────────────────────────────────────────── Clases */

export type ClaseDeFicha = "bici" | "carrera" | "natacion" | "fuerza" | "texto";

/** Qué versión de la ficha le toca. Sin pasos que enseñar, la de texto. */
export function claseDeFicha(s: SesionDeFicha): ClaseDeFicha {
  if (s.strength.length > 0) return "fuerza";
  const conPasos = (s.structure?.steps.length ?? 0) > 0;
  if (s.discipline_code === "natacion" && (conPasos || s.bloques != null)) return "natacion";
  if (s.discipline_code === "ciclismo" && conPasos) return "bici";
  if (s.discipline_code === "carrera" && conPasos) return "carrera";
  return "texto";
}

/* ───────────────────────────────────────────────────────────── Cifras */

const coma = (n: number, decimales: number) => n.toFixed(decimales).replace(".", ",");

/** El IF planificado, de «0,50» a «1,30»; null si falta algo o no es creíble. */
export function ifDelPlan(tss: number | null | undefined, duracionS: number | null | undefined): string | null {
  if (!tss || !duracionS || tss <= 0 || duracionS <= 0) return null;
  const valor = Math.sqrt(tss / ((duracionS / 3600) * 100));
  if (!Number.isFinite(valor) || valor < 0.3 || valor > 1.5) return null;
  return coma(valor, 2);
}

function duracion(s: number | null | undefined): CifraDeFicha | null {
  if (!s || s <= 0) return null;
  const c = cifraDeDuracion(s);
  return { etiqueta: "Duración", valor: c.valor, unidad: c.unidad };
}

function distancia(m: number | null | undefined): CifraDeFicha | null {
  if (!m || m <= 0) return null;
  const km = m / 1000;
  return { etiqueta: "Distancia", valor: coma(km, km >= 100 || Number.isInteger(km) ? 0 : 1), unidad: "km" };
}

function tss(v: number | null | undefined): CifraDeFicha | null {
  return v && v > 0 ? { etiqueta: "TSS", valor: String(Math.round(v)), unidad: null } : null;
}

const miles = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Las tres cifras de cabecera de una sesión, en el orden de su disciplina. */
export function cifrasDeLaFicha(s: SesionDeFicha): CifraDeFicha[] {
  const d = s.planned?.duration_s ?? null;
  const m = s.planned?.distance_m ?? null;
  const clase = claseDeFicha(s);
  let cifras: (CifraDeFicha | null)[];
  if (clase === "fuerza") {
    const series = s.strength.reduce((n, e) => n + e.sets, 0);
    cifras = [
      { etiqueta: "Ejercicios", valor: String(s.strength.length), unidad: null },
      series > 0 ? { etiqueta: "Series", valor: String(series), unidad: null } : null,
      duracion(d),
    ];
  } else if (clase === "natacion") {
    const piscina = s.structure?.pool_length_m;
    cifras = [
      m && m > 0 ? { etiqueta: "Total", valor: miles(m), unidad: "m" } : null,
      duracion(d),
      piscina ? { etiqueta: "Piscina", valor: String(piscina), unidad: "m" } : null,
    ];
  } else if (clase === "bici") {
    const fi = ifDelPlan(s.planned_tss, d);
    cifras = [duracion(d), tss(s.planned_tss), fi ? { etiqueta: "IF", valor: fi, unidad: null } : distancia(m)];
  } else if (clase === "carrera") {
    cifras = [duracion(d), distancia(m), tss(s.planned_tss)];
  } else {
    cifras = [duracion(d), distancia(m), { etiqueta: "Pasos", valor: "Sin detallar", unidad: null, texto: true }];
  }
  return cifras.filter((c): c is CifraDeFicha => c != null).slice(0, 3);
}

const NOMBRE_CORTO: Record<Disciplina, string> = { natacion: "Natación", ciclismo: "Bici", carrera: "Carrera" };

/** Las cifras de un encadenado: la duración de todo y la de cada tramo. */
export function cifrasDelEncadenado(tramos: readonly SesionDeFicha[]): CifraDeFicha[] {
  const total = tramos.reduce((n, t) => n + (t.planned?.duration_s ?? 0), 0);
  const cifras: (CifraDeFicha | null)[] = [duracion(total)];
  for (const t of tramos) {
    const c = duracion(t.planned?.duration_s);
    if (c && t.discipline_code) cifras.push({ ...c, etiqueta: NOMBRE_CORTO[t.discipline_code] });
  }
  return cifras.filter((c): c is CifraDeFicha => c != null).slice(0, 3);
}

/* ───────────────────────────────────────────────────────────── El día */

export interface EntradaDelDia<S extends SesionDeFicha = SesionDeFicha> {
  /** El id con el que se pide (`?sesion=`): el de su primera sesión. */
  id: string;
  /** Una sesión, o los tramos del encadenado en su orden. */
  sesiones: S[];
  encadenado: boolean;
  /** Lo que dice el selector: «Bici», «Fuerza», «Bici + Carrera». */
  etiqueta: string;
}

function etiquetaDe(s: SesionDeFicha): string {
  if (s.strength.length > 0) return "Fuerza";
  return s.discipline_code ? NOMBRE_CORTO[s.discipline_code] : "Sesión";
}

/** Las fichas del día, en su orden. Una bici seguida de carrera es una sola. */
export function entradasDelDia<S extends SesionDeFicha>(sesiones: readonly S[]): EntradaDelDia<S>[] {
  const tramos = tramosDeTransicion(sesiones)?.map((t) => t.sesion) ?? null;
  const delEncadenado = new Set(tramos?.map((t) => t.id));
  const entradas: EntradaDelDia<S>[] = [];
  let puesto = false;
  for (const s of sesiones) {
    if (tramos && delEncadenado.has(s.id)) {
      if (puesto) continue;
      puesto = true;
      entradas.push({ id: tramos[0]!.id, sesiones: tramos, encadenado: true, etiqueta: tramos.map(etiquetaDe).join(" + ") });
    } else {
      entradas.push({ id: s.id, sesiones: [s], encadenado: false, etiqueta: etiquetaDe(s) });
    }
  }
  // Dos «Carrera» el mismo día: «Carrera 1» y «Carrera 2».
  const veces = new Map<string, number>();
  for (const e of entradas) veces.set(e.etiqueta, (veces.get(e.etiqueta) ?? 0) + 1);
  const visto = new Map<string, number>();
  return entradas.map((e) => {
    if ((veces.get(e.etiqueta) ?? 0) < 2) return e;
    const n = (visto.get(e.etiqueta) ?? 0) + 1;
    visto.set(e.etiqueta, n);
    return { ...e, etiqueta: `${e.etiqueta} ${n}` };
  });
}

/**
 * La ficha que se enseña: la pedida (por el id de cualquiera de sus sesiones)
 * o, sin pedir, la primera con algo pendiente; si no queda nada, la primera.
 */
export function entradaElegida<S extends SesionDeFicha>(
  entradas: readonly EntradaDelDia<S>[],
  pedida: string | null | undefined,
): EntradaDelDia<S> | null {
  if (entradas.length === 0) return null;
  if (pedida) {
    const esa = entradas.find((e) => e.sesiones.some((s) => s.id === pedida));
    if (esa) return esa;
  }
  return entradas.find((e) => e.sesiones.some((s) => s.status === "planned")) ?? entradas[0]!;
}

/* ───────────────────────────────────────────────────────────── La acción */

export type AccionPrincipal =
  | "empezar-fuerza"
  | "descargar"
  | "marcar-hecha"
  | "preguntar"
  | "ver-actividad"
  | "reabrir"
  | null;

/**
 * El botón de la barra de abajo:
 *  · pendiente y de fuerza → «Empezar» (la fuerza guiada);
 *  · pendiente, con pasos y de hoy en adelante → «Descargar para mi reloj»;
 *  · pendiente y solo con el texto del entrenador → «Preguntar a…» (si tiene
 *    entrenador y el día no ha pasado);
 *  · pendiente en cualquier otro caso → «Marcar como hecha»;
 *  · hecha con actividad → «Ver la actividad»; omitida → «Reabrir».
 */
export function accionPrincipal(
  s: SesionDeFicha,
  { fecha, hoy, conEntrenador }: { fecha: string; hoy: string; conEntrenador: boolean },
): AccionPrincipal {
  if (s.status === "skipped") return "reabrir";
  if (s.status !== "planned") return s.actividades_emparejadas.length > 0 ? "ver-actividad" : null;
  if (s.strength.length > 0) return "empezar-fuerza";
  if (fecha >= hoy && formatosParaElReloj(s).ok) return "descargar";
  if (fecha >= hoy && conEntrenador && claseDeFicha(s) === "texto") return "preguntar";
  return "marcar-hecha";
}
