/**
 * EL BLOQUE Y LA SEMANA DE HOY (23-dic-2026): lo que dice el título grande
 * bajo «Hoy» («Miércoles, 23 de diciembre · Bloque 4 · Específico») y lo que
 * va junto a «Tu sesión» («Semana 2 de 3», corto para que quepa en la misma
 * línea que el enlace al calendario a 360 px). Puro: lo lee
 * `leerBloqueDeHoy` (bloque-de-hoy-servidor.ts).
 *
 * «Bloque N» numera los mesociclos de la periodización por fecha, como la app
 * del entrenador («Bloque {idx + 1}»). El tipo de semana es el que el
 * entrenador guarda en el microciclo (CARGA, IMPACTO, REC, AJUSTE, COMP);
 * si no lo guardó, no se inventa.
 */

export interface BloqueDeHoy {
  /** 1, 2, 3… por fecha dentro de la periodización. */
  numero: number | null;
  /** La fase del mesociclo («Base», «Específico»…). */
  fase: string | null;
  /** Semana del bloque en la que cae hoy, desde 1. */
  semana: number | null;
  /** Semanas que tiene el bloque. */
  semanas: number | null;
  /** «Carga», «Impacto»… (ya en palabras). */
  tipo: string | null;
}

export const TIPO_DE_SEMANA: Readonly<Record<string, string>> = {
  CARGA: "Carga",
  IMPACTO: "Impacto",
  REC: "Recuperación",
  AJUSTE: "Ajuste",
  COMP: "Competición",
};

const DIA_MS = 86_400_000;

function diaUtc(iso: string): number | null {
  const t = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? t : null;
}

/** En qué semana del bloque cae `lunes`, y cuántas tiene (fechas ISO, fin incluido). */
export function semanaDelBloque(
  lunes: string,
  inicio: string,
  fin: string,
): { semana: number; semanas: number } | null {
  const l = diaUtc(lunes);
  const i = diaUtc(inicio);
  const f = diaUtc(fin);
  if (l == null || i == null || f == null || f < i) return null;
  const semanas = Math.max(1, Math.ceil((f - i + DIA_MS) / (7 * DIA_MS)));
  const semana = Math.floor((l - i) / (7 * DIA_MS)) + 1;
  if (semana < 1 || semana > semanas) return null;
  return { semana, semanas };
}

/**
 * «Bloque 4 · Específico», «Bloque 4», «Específico» o null. Sin fase, el tipo
 * de semana («Bloque 4 · Impacto»).
 */
export function rotuloDelBloque(b: BloqueDeHoy | null): string | null {
  if (!b) return null;
  const partes = [b.numero != null ? `Bloque ${b.numero}` : null, b.fase?.trim() || b.tipo || null].filter(Boolean);
  return partes.length > 0 ? partes.join(" · ") : null;
}

/** «Semana 2 de 3» o null. */
export function rotuloDeLaSemana(b: BloqueDeHoy | null): string | null {
  if (!b || b.semana == null || b.semanas == null) return null;
  return `Semana ${b.semana} de ${b.semanas}`;
}
