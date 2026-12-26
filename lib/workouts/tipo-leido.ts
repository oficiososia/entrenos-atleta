/**
 * tipo-leido.ts — EL TIPO DE UN ENTRENO, DEDUCIDO de lo escrito: su estructura
 * guardada o, en un «Libre», su texto. Las reglas, su orden y sus números se
 * explican en `tipo-de-entreno.ts`, que es quien los tiene. PURO.
 *
 * Va aparte (26-dic-2026) porque necesita el lector de entrenos
 * (`parser.ts` → `structure.ts` → `zod`): con todo junto, Hoy y Calendario se
 * descargaban `zod` en el navegador solo para escribir «Carrera · Series».
 * Solo lo llama el servidor: `lib/athlete/calendar.ts` y `lib/athlete/queries.ts`.
 */

import { maxZone } from "@/lib/workouts/segmentar-sesion";
import { parseWorkoutDescription } from "@/lib/workouts/parser";
import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { PARAMETROS_TIPO_DE_ENTRENO, tipoDelEntrenador, type TipoDeEntreno } from "@/lib/workouts/tipo-de-entreno";

/* -------------------------------------------------------------------------- */
/* Lo que se lee del texto                                                    */
/* -------------------------------------------------------------------------- */

/** Tramos cortos de activación por su nombre: rectas, progresivos, aceleraciones. */
const ACTIVACION_RE = /\b(rectas?|progresiv[oa]s|aceleraci[oó]n(?:es)?|prog)\b/i;
/** Lo mismo, escrito con su número delante («6 rectas», «4x30" progresivos»): eso es activación en un texto. */
const ACTIVACION_CONTADA_RE = /\b\d+\s*(?:x\s*\d+\s*(?:["'”’]|seg|s\b)?\s*)?(rectas|progresivos|aceleraciones)\b/i;
/** Esfuerzo máximo sin zona: cuenta como intenso. */
const MAXIMO_RE = /\b(all\s*out|sprints?|m[aá]xim[oa]s?|a tope)\b/i;
/** Señales de rodaje suave. */
const SUAVE_RE = /\b(suaves?|f[aá]cil(?:es)?|continuo|rodaje|regenerativ[oa]|tranquil[oa])\b/i;
/** Lo que el entrenador llama largo con su palabra. */
const LARGO_RE = /\b(?:rodaje|tirada|salida)\s+larg[oa]\b/i;
/** Técnica nombrada. */
const TECNICA_RE = /\bt[eé]cnic[ao]\b/i;
/** Repeticiones: «3x10'», «10x100», «2x(…)». */
const REPETICIONES_RE = /\b\d+\s*x\s*[(\d]/i;

/* -------------------------------------------------------------------------- */
/* Lo que se lee de la estructura                                             */
/* -------------------------------------------------------------------------- */

interface Tramo {
  /** interval / ramp = trabajo o rodaje; rest = recuperación. */
  descanso: boolean;
  segundos: number | null;
  metros: number | null;
  /** La zona más alta del tramo (en una rampa, la de llegada), o `null`. */
  zona: number | null;
  /** Modificador y nota, para las palabras («Progresivos», «all out», «suaves»). */
  palabras: string;
  /** ¿Está dentro de una repetición? */
  repetido: boolean;
  /** Natación: ejercicio técnico. */
  tecnica: boolean;
}

function numZona(z: string | undefined): number | null {
  if (!z) return null;
  const m = /([1-8])/.exec(z);
  return m ? Number(m[1]) : null;
}

/** Aplana la estructura multiplicando las repeticiones (sin perder el modificador). */
function tramos(steps: readonly Step[], veces = 1, repetido = false, out: Tramo[] = []): Tramo[] {
  for (const s of steps) {
    if (s.type === "repeat") {
      tramos(s.children ?? [], veces * (s.reps ?? 1), repetido || (s.reps ?? 1) > 1, out);
      continue;
    }
    const zona =
      s.type === "ramp"
        ? Math.max(numZona(s.ramp_from?.zone) ?? 0, numZona(s.ramp_to?.zone) ?? 0) || null
        : numZona(s.target?.zone);
    const palabras = [s.target?.modifier, s.ramp_to?.modifier, s.note].filter(Boolean).join(" ");
    for (let i = 0; i < veces; i++) {
      out.push({
        descanso: s.type === "rest",
        segundos: s.duration_s ?? null,
        metros: s.distance_m ?? null,
        zona,
        palabras,
        repetido,
        tecnica: s.mode === "tecnica",
      });
    }
  }
  return out;
}

type Lectura =
  | { tipo: "series" }
  | { tipo: "activacion" }
  | { tipo: "continuo"; segundos: number }
  | { tipo: "nada" };

/** Carrera y ciclismo: lo que dice la estructura. */
function leerResistencia(
  structure: WorkoutStructure,
  disciplina: "carrera" | "ciclismo",
  duracionPlanS: number | null,
): Lectura {
  const P = PARAMETROS_TIPO_DE_ENTRENO;
  const todos = tramos(structure.steps);
  const v = P.velocidadAproximadaMs[disciplina];
  const seg = (t: Tramo) => t.segundos ?? (t.metros != null ? t.metros / v : 0);
  const total = Math.max(
    todos.reduce((acc, t) => acc + seg(t), 0),
    duracionPlanS ?? 0,
  );
  const trabajo = todos.filter((t) => !t.descanso);
  if (trabajo.length === 0) return { tipo: "nada" };

  const intenso = (t: Tramo) =>
    (t.zona != null && t.zona >= P.zonaMinimaDeTrabajo) || ACTIVACION_RE.test(t.palabras) || MAXIMO_RE.test(t.palabras);
  const corto = (t: Tramo) =>
    (t.segundos != null && t.segundos <= P.duracionMaximaDeActivacionS) ||
    (t.metros != null && t.metros <= P.distanciaMaximaDeActivacionM);
  // Un «all out» nunca es activación, por corto que sea: los sprints a tope son
  // la sesión («2x(6x10" ALL OUT)» en bici = series, decidido el 29-oct).
  const deActivacion = (t: Tramo) =>
    intenso(t) && corto(t) && !MAXIMO_RE.test(t.palabras) && (t.zona == null || t.zona >= P.zonaMinimaDeActivacion);
  const deSeries = (t: Tramo) =>
    intenso(t) &&
    !deActivacion(t) &&
    (t.repetido || (t.zona != null && t.zona >= P.zonaMinimaDeTramoContinuo) || MAXIMO_RE.test(t.palabras));

  if (trabajo.some(deSeries)) return { tipo: "series" };
  const activacion = trabajo.filter(deActivacion);
  if (activacion.length > 0) {
    const parte = total > 0 ? activacion.reduce((acc, t) => acc + seg(t), 0) / total : 1;
    return parte <= P.proporcionMaximaDeActivacion ? { tipo: "activacion" } : { tipo: "series" };
  }
  // Continuo: hace falta alguna señal de suave (Z1-Z2 o la palabra); un Z3 continuo sin más no se afirma.
  const suave = trabajo.some((t) => (t.zona != null && t.zona <= 2) || SUAVE_RE.test(t.palabras));
  const dudoso = trabajo.some((t) => t.zona != null && t.zona >= P.zonaMinimaDeTrabajo);
  if (!suave || dudoso) return { tipo: "nada" };
  return { tipo: "continuo", segundos: total };
}

/** Natación: series, técnica o nada (no hay «rodaje» en piscina). */
function leerNado(structure: WorkoutStructure): TipoDeEntreno | null {
  const P = PARAMETROS_TIPO_DE_ENTRENO;
  const trabajo = tramos(structure.steps).filter((t) => !t.descanso && t.metros != null);
  const total = trabajo.reduce((acc, t) => acc + (t.metros ?? 0), 0);
  if (total <= 0) return null;
  const parte = (f: (t: Tramo) => boolean) =>
    trabajo.filter(f).reduce((acc, t) => acc + (t.metros ?? 0), 0) / total;
  if (parte((t) => t.tecnica) >= P.proporcionMinimaDeTecnicaEnNado) return "Técnica";
  if (parte((t) => t.zona != null && t.zona >= P.zonaMinimaDeTrabajo) >= P.proporcionMinimaDeSeriesEnNado) {
    return "Series";
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* La entrada                                                                 */
/* -------------------------------------------------------------------------- */

export interface EntradaDelTipo {
  disciplina: DisciplineCode | null;
  /** Sesión de gimnasio (Libre «Fuerza · …» o con ejercicios de fuerza). */
  esFuerza?: boolean;
  /** `group_plan_slots.tipo_sesion` del hueco de la asignación, si lo hay. */
  tipoSesion?: string | null;
  /** La estructura guardada (entreno del catálogo). */
  structure?: WorkoutStructure | null;
  /** El texto del entreno (el cuerpo del Libre, o la descripción del catálogo). */
  texto?: string | null;
  /** La cabecera del Libre («Carrera · Rodaje largo»), que también cuenta para las palabras. */
  cabecera?: string | null;
  /** Duración planificada de la fila (`planned_duration_s`). */
  duracionPlanS?: number | null;
}

/**
 * Un rodaje continuo, mirado SOLO: «Rodaje largo» si lo dice el entrenador
 * con su palabra; si no, «Rodaje». Si es el más largo de su semana lo decide
 * `rodajesLargosDeLaSemana`, que ve la semana entera.
 */
function rodajeSolo(largoDicho: boolean): TipoDeEntreno {
  return largoDicho ? "Rodaje largo" : "Rodaje";
}

/** El tipo de una sesión, o `null` si no se puede decir sin inventar. */
export function tipoDeEntreno(e: EntradaDelTipo): TipoDeEntreno | null {
  const delEntrenador = tipoDelEntrenador(e.tipoSesion, e.disciplina);
  if (delEntrenador) return delEntrenador;
  if (e.esFuerza) return "Fuerza";
  const d = e.disciplina;
  if (!d) return null;

  const texto = (e.texto ?? "").trim();
  const palabras = `${e.cabecera ?? ""}\n${texto}`;
  // La estructura: la guardada o, si no hay, la que saca el lector del texto.
  let structure = e.structure ?? null;
  let entera = structure != null;
  if (!structure && texto) {
    const leido = parseWorkoutDescription(texto, d);
    structure = leido.structure;
    entera = leido.status === "parsed";
  }
  const conPasos = structure != null && structure.steps.length > 0;
  const zonaDelTexto = maxZone(palabras);
  const repeticiones = REPETICIONES_RE.test(texto);

  if (d === "natacion") {
    if (TECNICA_RE.test(palabras)) return "Técnica";
    if (conPasos && entera) return leerNado(structure!);
    // Lo que el lector no entendió entero: si la zona dura del texto NO llegó a
    // la estructura (se quedó en la nota: «400 suave + 10x100 Z3 r20"»), las
    // series se ven en el texto; si llegó, se mide en la estructura.
    const zonaDura = PARAMETROS_TIPO_DE_ENTRENO.zonaMinimaDeTrabajo;
    const durosMedidos = conPasos && tramos(structure!.steps).some((t) => t.zona != null && t.zona >= zonaDura);
    if (!durosMedidos && zonaDelTexto != null && zonaDelTexto >= zonaDura && repeticiones) return "Series";
    return conPasos ? leerNado(structure!) : null;
  }

  const largoDicho = LARGO_RE.test(palabras);
  const duracionPlan = e.duracionPlanS ?? null;
  if (conPasos) {
    const l = leerResistencia(structure!, d, duracionPlan);
    // Lo que el lector midió entero manda; de uno a medias solo se fía «series»
    // (un tramo duro medido es duro aunque falte el resto).
    if (entera || l.tipo === "series") {
      if (l.tipo === "series") return "Series";
      if (l.tipo === "activacion") return "Rodaje con activación";
      if (l.tipo === "continuo") return rodajeSolo(largoDicho);
      if (entera) return null;
    }
  }

  // El texto, cuando el lector no lo leyó entero.
  if (zonaDelTexto != null && zonaDelTexto >= PARAMETROS_TIPO_DE_ENTRENO.zonaMinimaDeTrabajo && repeticiones) {
    return "Series";
  }
  if (zonaDelTexto != null && zonaDelTexto >= PARAMETROS_TIPO_DE_ENTRENO.zonaMinimaDeTramoContinuo) return null;
  if (ACTIVACION_CONTADA_RE.test(palabras)) return "Rodaje con activación";
  const suave = (zonaDelTexto != null && zonaDelTexto <= 2) || SUAVE_RE.test(palabras) || largoDicho;
  if (suave) return rodajeSolo(largoDicho);
  return null;
}
