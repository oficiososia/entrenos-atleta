import { horasMinutos } from "@/lib/athlete/semana-del-calendario";
import { formatNumber } from "@/lib/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";

/**
 * medidas.ts — lo hecho frente a lo puesto, en texto. PURO y sin nada de
 * servidor: lo usan la fila del día de la semana (`dias.tsx`) y la agenda del
 * mes (`agenda.ts`), que lo calcula en el servidor y lo pasa ya escrito.
 */

/** La natación se cuenta SIEMPRE en metros («3200 m», no «3,2 km»), como en la piscina. */
export function distancia(m: number, disciplina: DisciplineCode | null = null): string {
  if (m < 1000 || disciplina === "natacion") return `${formatNumber(Math.round(m))} m`;
  const k = m / 1000;
  return `${formatNumber(k, k >= 100 ? 0 : 1)} km`;
}

/** «1:30 · 10 km» (o «0:52 · 3200 m» nadando): lo que se puede decir de un volumen, o `null`. */
export function volumen(
  segundos: number | null | undefined,
  metros: number | null | undefined,
  disciplina: DisciplineCode | null,
): string | null {
  const partes: string[] = [];
  if (segundos && segundos > 0) partes.push(horasMinutos(segundos));
  if (metros && metros > 0) partes.push(distancia(metros, disciplina));
  return partes.length > 0 ? partes.join(" · ") : null;
}

/** Una medida comparada: lo hecho en tinta y, detrás y en gris, lo planificado. */
export interface Comparada {
  hecho: string | null;
  plan: string | null;
}

/**
 * Lo hecho frente a lo puesto, MEDIDA A MEDIDA y con la forma de la tarjeta de
 * volumen: «0:44 / 0:45 · 7,4 / 7,5 km». Lo hecho delante y en tinta, lo
 * planificado detrás de la barra y en gris; la unidad, una vez al final si es
 * la misma. Si las dos cifras se escriben igual se dice una vez (es hecho y
 * plan a la vez): «0:40 · 2020 / 2000 m», no «0:40 / 0:40».
 *
 * Antes eran dos volúmenes enteros —«0:40 · 2000 m» y debajo «→ 0:40 · 2020
 * m»— y no se sabía cuál era cuál sin leer la flecha.
 */
export function comparar(
  plan: { segundos?: number | null; metros?: number | null; disciplina: DisciplineCode | null },
  hecho: { segundos?: number | null; metros?: number | null; disciplina: DisciplineCode | null } | null,
): Comparada[] {
  const medidas: Comparada[] = [];
  const t = (s: number | null | undefined) => (s && s > 0 ? horasMinutos(s) : null);
  const d = (m: number | null | undefined, disc: DisciplineCode | null) =>
    m && m > 0 ? distancia(m, disc) : null;
  const tiempo = { plan: t(plan.segundos), hecho: hecho ? t(hecho.segundos) : null };
  const metros = {
    plan: d(plan.metros, plan.disciplina),
    hecho: hecho ? d(hecho.metros, hecho.disciplina) : null,
  };
  for (const m of [tiempo, metros]) {
    if (!m.plan && !m.hecho) continue;
    if (m.plan && m.hecho) {
      if (m.plan === m.hecho) {
        medidas.push({ hecho: m.hecho, plan: null });
        continue;
      }
      // «7,4 km / 7,5 km» → «7,4 / 7,5 km»: la unidad, una vez.
      const unidad = / (m|km)$/.exec(m.plan)?.[0];
      const hechoSinUnidad = unidad && m.hecho.endsWith(unidad) ? m.hecho.slice(0, -unidad.length) : m.hecho;
      medidas.push({ hecho: hechoSinUnidad, plan: m.plan });
    } else {
      medidas.push(m);
    }
  }
  return medidas;
}

