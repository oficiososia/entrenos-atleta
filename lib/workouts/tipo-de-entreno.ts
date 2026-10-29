/**
 * tipo-de-entreno.ts — QUÉ TIPO DE ENTRENO es una sesión, en una palabra para
 * el atleta: «Series», «Rodaje», «Rodaje con activación», «Rodaje largo»,
 * «Técnica», «Fuerza». Va al lado de la disciplina en el calendario (Semana y
 * Mes), la tarjeta del día y Hoy: «Carrera · Series». PURO.
 *
 * Petición del atleta (29-oct-2026), viendo la semana: cada entreno salía solo
 * como «Carrera», «Ciclismo», «Natación».
 *
 * ## De dónde sale, en este orden
 *
 *  1. Lo que dijo el ENTRENADOR: el hueco del plan del grupo guarda su tipo
 *     (`group_plan_slots.tipo_sesion`: suave · larga · series · tecnica · gym,
 *     el vocabulario de la mini semana de entrenos-online,
 *     `lib/periodization/mini-semana.ts` TIPOS_DE_SESION). Le llega al atleta
 *     por `workout_assignments.group_slot_id` (la policy
 *     `group_plan_slots_athlete_read` le deja leer los huecos de SUS
 *     asignaciones). Medido el 29-oct: hoy solo lo traen las de gimnasio (28 de
 *     490 asignaciones, todas «gym»); el resto de huecos son viejos o puestos
 *     sin tipo. En natación «suave» y «larga» NO se traducen: «rodaje» no es
 *     palabra de piscina, y mejor nada que una palabra suya mal puesta.
 *  2. Si no, se DEDUCE de lo escrito, con reglas deterministas cuyos números
 *     son doctrina y viven con nombre en `PARAMETROS_TIPO_DE_ENTRENO`:
 *       · la estructura guardada (entreno del catálogo) o, en un «Libre», la
 *         que saca el lector (`parseWorkoutDescription`) de su texto;
 *       · y, cuando el lector no lo entiende entero (prosa: «Rodaje 50' Z2»,
 *         «Rodaje 40' Z1-Z2 + 6 rectas»), unas reglas sobre el TEXTO.
 *  3. Si nada permite decidirlo: `null`, no se pone tipo. Un tipo falso es
 *     peor que ninguno.
 *
 * Una actividad suelta (lo hecho sin plan) no se clasifica: no hay intención
 * que leer.
 *
 * ## Parentesco (UN concepto, UN sitio)
 *
 * El entrenador tiene su propia deducción para los huecos viejos
 * (entrenos-online `lib/athletes/lesiones/tipo-de-sesion.ts`): mira la ZONA
 * del hueco y la semana entera (la más larga de la disciplina = «larga"). Aquí
 * no hay hueco ni semana del grupo, hay el entreno escrito; por eso esto lee su
 * estructura. Lo que SÍ se comparte es el umbral: «series» empieza en Z3
 * (`ZONA_MINIMA_DE_SERIES = 3` allí, `zonaMinimaDeTrabajo` aquí). Si él lo
 * mueve, se mueve en los dos.
 *
 * Lo usan `lib/athlete/calendar.ts` (calendario) y `lib/athlete/queries.ts`
 * (Hoy y el día); lo prueba `tipo-de-entreno.test.ts` con sesiones reales.
 */

import { maxZone } from "@/lib/workouts/segmentar-sesion";
import { parseWorkoutDescription } from "@/lib/workouts/parser";
import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { DisciplineCode } from "@/lib/workouts/stringify";

export const TIPOS_DE_ENTRENO = [
  "Series",
  "Rodaje",
  "Rodaje con activación",
  "Rodaje largo",
  "Técnica",
  "Fuerza",
] as const;
export type TipoDeEntreno = (typeof TIPOS_DE_ENTRENO)[number];

/**
 * Los números de la deducción. Son DOCTRINA (variables, no constantes
 * escondidas): se calibran con el entrenador, no aquí.
 */
export const PARAMETROS_TIPO_DE_ENTRENO = {
  /** Desde esta zona un tramo repetido es TRABAJO de series (el `ZONA_MINIMA_DE_SERIES` del entrenador). */
  zonaMinimaDeTrabajo: 3,
  /** Desde esta zona un tramo CONTINUO (sin repetir) ya es trabajo de series, no rodaje. */
  zonaMinimaDeTramoContinuo: 4,
  /** Un tramo corto e intenso es «activación» (rectas, progresivos) desde esta zona… */
  zonaMinimaDeActivacion: 5,
  /** …si dura como mucho esto… */
  duracionMaximaDeActivacionS: 60,
  /** …o mide como mucho esto (las «100 Z8» de carrera). */
  distanciaMaximaDeActivacionM: 200,
  /** …y entre todos suman como mucho esta parte de la sesión. Si pasan, son series. */
  proporcionMaximaDeActivacion: 0.15,
  /**
   * «Rodaje largo» es el rodaje MÁS LARGO de la semana en su disciplina, dure
   * lo que dure (decisión del atleta, 29-oct-2026: un umbral fijo de 75' / 2 h 30
   * dejaba como «Rodaje» los domingos de 65-70'). Hace falta que esa semana haya
   * al menos estas sesiones de la disciplina: con una sola, no hay «más larga».
   * Ver `rodajesLargosDeLaSemana`.
   */
  sesionesMinimasParaElLargo: 2,
  /** Natación: «Series» si el trabajo en Z3+ es al menos esta parte de los metros. */
  proporcionMinimaDeSeriesEnNado: 0.2,
  /** Natación: «Técnica» si los ejercicios técnicos son al menos esta parte de los metros. */
  proporcionMinimaDeTecnicaEnNado: 0.5,
  /**
   * Para comparar un tramo en metros con una sesión en tiempo (las «100 Z8»
   * dentro de un rodaje de 45'): velocidad aproximada, en m/s. Solo sirve
   * para la proporción de la activación, nunca para decidir solo.
   */
  velocidadAproximadaMs: { carrera: 3.5, ciclismo: 8, natacion: 0.8 } as const,
} as const;

/** Lo que dijo el entrenador (`group_plan_slots.tipo_sesion`) → la palabra del atleta. */
export function tipoDelEntrenador(
  tipo: string | null | undefined,
  disciplina: DisciplineCode | null,
): TipoDeEntreno | null {
  switch (tipo) {
    case "gym":
      return "Fuerza";
    case "series":
      return "Series";
    case "tecnica":
      return "Técnica";
    case "suave":
      return disciplina === "natacion" ? null : "Rodaje";
    case "larga":
      return disciplina === "natacion" ? null : "Rodaje largo";
    default:
      return null;
  }
}

/**
 * Lo que hay que pedir de `workout_assignments` para saber el tipo del
 * entrenador: el hueco del grupo y si la asignación se retocó a mano. Lo
 * comparten las dos lecturas de asignaciones (calendario y Hoy/día).
 */
export const SELECT_DEL_TIPO_DEL_HUECO =
  "is_manual_override, group_plan_slots!workout_assignments_group_slot_id_fkey ( tipo_sesion )";

/**
 * El `tipo_sesion` del hueco de una fila, o `null`. Si la asignación se retocó
 * a mano (`is_manual_override`), lo del hueco ya puede no ser lo que hay: no
 * se usa y se deduce de lo escrito.
 */
export function tipoSesionDeLaFila(fila: {
  is_manual_override?: boolean | null;
  group_plan_slots?: { tipo_sesion: string | null } | null;
}): string | null {
  if (fila.is_manual_override) return null;
  return fila.group_plan_slots?.tipo_sesion ?? null;
}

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

/**
 * El título con su tipo: «Carrera» → «Carrera · Series». Si el título ya lo
 * dice («Carrera · Rodaje largo», la cabecera del importador) se deja como
 * está, y sin tipo, también.
 */
export function tituloConTipo(titulo: string, tipo: TipoDeEntreno | null): string {
  if (!tipo) return titulo;
  if (titulo.toLocaleLowerCase("es").includes(tipo.toLocaleLowerCase("es"))) return titulo;
  return `${titulo} · ${tipo}`;
}

/* -------------------------------------------------------------------------- */
/* El rodaje largo, que solo se ve mirando la semana                          */
/* -------------------------------------------------------------------------- */

/** Lo que hace falta de cada sesión para decidir cuál es el rodaje largo de su semana. */
export interface SesionDeLaSemana {
  /** `scheduled_date`, YYYY-MM-DD. */
  fecha: string;
  disciplina: DisciplineCode | null;
  tipo: TipoDeEntreno | null;
  /** Duración planificada, en segundos. */
  duracionS: number | null;
}

/** El lunes de la semana de `fecha` (YYYY-MM-DD), en UTC para no depender del huso. */
export function lunesDeLaSemana(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** El domingo de la semana de `fecha` (YYYY-MM-DD). */
export function domingoDeLaSemana(fecha: string): string {
  const d = new Date(`${lunesDeLaSemana(fecha)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}

/**
 * Los índices de las sesiones que son el «Rodaje largo» de su semana: por cada
 * semana (lunes a domingo) y disciplina de resistencia (carrera, bici), la
 * sesión MÁS LARGA si es un «Rodaje» y dura estrictamente más que todas las
 * demás de esa disciplina esa semana —las series incluidas: si lo más largo es
 * una sesión de series, no hay rodaje largo—. Hacen falta al menos
 * `sesionesMinimasParaElLargo` sesiones de la disciplina; y si el entrenador ya
 * llamó largo a alguna («Rodaje largo» de su hueco o de su texto), esa semana
 * no se marca otra.
 *
 * Quien lo llama tiene que pasar la SEMANA ENTERA de cada sesión que pinta:
 * con media semana, «la más larga» saldría mal.
 */
export function rodajesLargosDeLaSemana(sesiones: readonly SesionDeLaSemana[]): Set<number> {
  const grupos = new Map<string, number[]>();
  sesiones.forEach((s, i) => {
    if (s.disciplina !== "carrera" && s.disciplina !== "ciclismo") return;
    const clave = `${lunesDeLaSemana(s.fecha)}|${s.disciplina}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), i]);
  });

  const largos = new Set<number>();
  for (const indices of grupos.values()) {
    if (indices.length < PARAMETROS_TIPO_DE_ENTRENO.sesionesMinimasParaElLargo) continue;
    if (indices.some((i) => sesiones[i]!.tipo === "Rodaje largo")) continue;
    const conDuracion = indices.filter((i) => (sesiones[i]!.duracionS ?? 0) > 0);
    if (conDuracion.length === 0) continue;
    const maxima = Math.max(...conDuracion.map((i) => sesiones[i]!.duracionS!));
    const empatadas = conDuracion.filter((i) => sesiones[i]!.duracionS === maxima);
    if (empatadas.length !== 1) continue;
    const ganadora = empatadas[0]!;
    if (sesiones[ganadora]!.tipo === "Rodaje") largos.add(ganadora);
  }
  return largos;
}
