/**
 * ¿LLEVA TIEMPO ESTA SESIÓN? — solo las de AL AIRE LIBRE: bici, carrera y
 * aguas abiertas. Piscina, rodillo, cinta y gimnasio, no. Lo usa
 * `components/meteo/tiempo-de-la-sesion.tsx` para decidir si pinta la tarjeta.
 *
 * ES UNA HEURÍSTICA, Y SE SABE (2026-10-31). Una sesión PLANIFICADA no lleva
 * ninguna marca de interior/exterior en el modelo:
 *   · `workout_assignments` no tiene campo de lugar; `athletes.equipment_profile`
 *     dice qué material TIENE el atleta (`rodillo`, `cinta`…), no dónde hace
 *     cada sesión.
 *   · `lib/actividades/discipline.ts` distingue `VirtualRide`/`OpenWaterSwim`,
 *     pero eso es de ACTIVIDADES hechas (lo que manda el reloj), no del plan.
 *   · Lo único fiable es la marca de AGUAS ABIERTAS del entrenador en el texto
 *     de natación (`0W`/`OW`/`open water`, `SWIM_AGUAS_ABIERTAS_RE`), que el
 *     lector deja como nota «aguas abiertas» en el paso.
 * Así que: bici y carrera SÍ llevan tiempo salvo que el título diga rodillo,
 * cinta, indoor, Zwift o spinning; natación NO, salvo que el título o una
 * nota de la estructura digan aguas abiertas (o mar, lago, embalse, playa).
 * Una sesión de bici en rodillo cuyo título no lo diga sale con tiempo: es el
 * límite conocido.
 *
 * PURO, con su test al lado.
 */
import type { WorkoutStructure, Step } from "@/lib/workouts/structure";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { SWIM_AGUAS_ABIERTAS_NOTA, SWIM_AGUAS_ABIERTAS_RE } from "@/lib/workouts/vocabulario-natacion";

export interface SesionParaElTiempo {
  discipline_code: DisciplineCode | null;
  title: string;
  structure: WorkoutStructure | null;
}

function sinTildes(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Bici o carrera bajo techo, dicho en el título. */
const BAJO_TECHO_RE = /\b(rodillo|cinta|indoor|zwift|spinning|ciclo ?indoor|trainer)\b/;

/** Natación fuera de la piscina, dicho en el título. */
const AGUAS_ABIERTAS_RE = /\b(aguas abiertas|mar|lago|embalse|pantano|playa)\b/;

function hayNotaDeAguasAbiertas(pasos: readonly Step[] | undefined): boolean {
  return (pasos ?? []).some(
    (p) => (p.note ? sinTildes(p.note).includes(SWIM_AGUAS_ABIERTAS_NOTA) : false) || hayNotaDeAguasAbiertas(p.children),
  );
}

export function llevaTiempo(s: SesionParaElTiempo): boolean {
  const titulo = sinTildes(s.title ?? "");
  switch (s.discipline_code) {
    case "ciclismo":
    case "carrera":
      return !BAJO_TECHO_RE.test(titulo);
    case "natacion":
      return (
        AGUAS_ABIERTAS_RE.test(titulo) ||
        SWIM_AGUAS_ABIERTAS_RE.test(s.title ?? "") ||
        hayNotaDeAguasAbiertas(s.structure?.steps)
      );
    default:
      // Fuerza, o un Libre sin disciplina: no se sabe que sea fuera.
      return false;
  }
}
