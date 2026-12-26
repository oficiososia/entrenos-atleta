/**
 * LA HOJA DE LA PISCINA, POR BLOQUES (23-dic-2026). Un entreno del catálogo
 * trae sus pasos en una lista plana: `bloquesDeEstructura` los maqueta en una
 * sola sección sin nombre. Aquí se agrupan en «Calentamiento», «Serie
 * principal» y «Vuelta a la calma», cada uno con su subtotal.
 *
 * El papel de cada paso NO se inventa aquí: lo decide el segmentador de la
 * casa (`classifySession`, calibrado contra las sesiones del entrenador: la
 * calma se busca solo desde la cola, la preparación solo desde la cabeza y lo
 * de en medio es el bloque principal). Se le pasa cada paso de primer nivel en
 * su propia notación y solo se acepta su lectura si devuelve UNA isla por
 * paso, todas con papel y con un bloque principal de verdad. Si algo no casa,
 * `null`: la hoja se queda como venía, en una lista.
 *
 * Puro (`hoja.test.ts`).
 */
import { bloquesDeEstructura, type EntrenoPorBloques, type Fila, type SeccionDeBloques } from "@/lib/workouts/entreno-por-bloques";
import type { DisciplineCode } from "@/lib/workouts/parser";
import { classifySession, ETIQUETA_ROL, type RolSegmento } from "@/lib/workouts/segmentar-sesion";
import { stringifyStructure } from "@/lib/workouts/stringify";
import type { WorkoutStructure } from "@/lib/workouts/structure";

/** Una pieza suelta («200») ya dice lo que mide: su sección no repite el total. */
function esPiezaSuelta(filas: readonly Fila[]): boolean {
  const unica = filas.length === 1 ? filas[0]! : null;
  return unica != null && unica.tipo === "serie" && unica.veces == null;
}

export function hojaPorBloques(structure: WorkoutStructure | null | undefined, disciplina: DisciplineCode): EntrenoPorBloques | null {
  if (!structure || structure.steps.length < 2) return null;
  const entero = bloquesDeEstructura(structure, disciplina);
  if (!entero) return null;

  const textos = structure.steps.map((paso) => stringifyStructure({ ...structure, steps: [paso] }, disciplina).trim());
  if (textos.some((t) => t === "")) return null;
  const leida = classifySession(textos.join(" + "), disciplina);
  if (leida.forma !== "completa" || leida.islands.length !== structure.steps.length) return null;
  if (leida.roles.some((r) => r == null)) return null;
  const roles = leida.roles as RolSegmento[];

  const secciones: SeccionDeBloques[] = [];
  let desde = 0;
  while (desde < roles.length) {
    let hasta = desde;
    while (hasta + 1 < roles.length && roles[hasta + 1] === roles[desde]) hasta++;
    const tramo = bloquesDeEstructura({ ...structure, steps: structure.steps.slice(desde, hasta + 1) }, disciplina);
    if (!tramo) return null;
    const filas = tramo.secciones.flatMap((s) => s.filas);
    secciones.push({ titulo: ETIQUETA_ROL[roles[desde]!], filas, total: esPiezaSuelta(filas) ? null : tramo.total });
    desde = hasta + 1;
  }
  // Un solo bloque no agrupa nada: la lista de siempre.
  if (secciones.length < 2) return null;
  return { ...entero, secciones };
}
