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
 * ## Dos ficheros (26-dic-2026)
 *
 * La deducción (`tipoDeEntreno`, el punto 2) vive en `tipo-leido.ts`, que
 * necesita el lector de entrenos y, con él, `zod`. Aquí queda lo que no los
 * necesita: los tipos, los números, lo que dijo el entrenador, el título y el
 * rodaje largo de la semana. ESTE fichero llega al navegador en Hoy y en
 * Calendario (`tituloConTipo`): no debe importar nada que no sea un tipo.
 *
 * Lo usan `lib/athlete/calendar.ts` (calendario) y `lib/athlete/queries.ts`
 * (Hoy y el día); lo prueba `tipo-de-entreno.test.ts` con sesiones reales.
 */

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
