/**
 * EL GRUPO FUERA DE `/grupo`: lo que se enseña de él en «Hoy» (la insignia
 * recién ganada y la tarjeta «Tu grupo») y en el detalle de un día («El grupo
 * hoy»). Solo ELIGE y REDACTA sobre lo que ya devolvieron las RPC de la
 * sección social (`contrato.ts`): no calcula nada que la base no haya dado.
 *
 * Lo que NO se sabe no se inventa: la base solo enseña lo HECHO por los
 * compañeros que comparten (`grupo_feed`), nunca su plan. Por eso «El grupo
 * hoy» dice quién ha entrenado ese día, no quién tiene sesión; y en un día
 * futuro, o más atrás de lo que cubre el feed, no dice nada.
 *
 * PURO; lo prueba `en-hoy.test.ts`. Lo usan `en-hoy-queries.ts`,
 * `components/hoy/grupo-en-hoy.tsx` y `components/hoy/insignia-reciente.tsx`.
 */

import type { FilaFeed, FilaInsignia, FilaMisAjustes } from "@/lib/grupo-social/contrato";
import { esClaveInsignia, tituloDeInsignia, type ClaveInsignia } from "@/lib/grupo-social/insignias";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";
import { sumarDias } from "@/lib/grupo-social/semana";

/** Cuántos días se sigue enseñando en «Hoy» una insignia como «nueva». */
export const DIAS_DE_INSIGNIA_NUEVA = 7;

/** Cuántas líneas del feed lleva la tarjeta «Tu grupo». */
export const LINEAS_DEL_GRUPO_EN_HOY = 3;

/**
 * ¿Puede ver lo de sus compañeros? Lo mismo que exige la base para el feed:
 * mayor de edad y compartiendo sus entrenos (quien no comparte, no ve). Sin
 * esto, ni la tarjeta del grupo ni «El grupo hoy» se pintan.
 */
export function veAlGrupo(a: Pick<FilaMisAjustes, "comparte_entrenos" | "es_menor">): boolean {
  return a.comparte_entrenos && !a.es_menor;
}

/* ── La insignia nueva ──────────────────────────────────────────────────── */

export interface InsigniaReciente {
  id: string;
  clave: ClaveInsignia;
  titulo: string;
  /** El `detalle` de la base, solo con lo que el dibujo sabe leer (texto o número). */
  detalle: Readonly<Record<string, number | string>>;
  /** Día local de Madrid en que se ganó («YYYY-MM-DD»). */
  dia: string;
}

const DIA_MADRID = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" });

function diaDe(iso: string): string | null {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? DIA_MADRID.format(new Date(t)) : null;
}

/**
 * La última insignia de SU ficha del grupo ganada en los últimos
 * `DIAS_DE_INSIGNIA_NUEVA` días (hoy incluido), o `null`. Las de otras fichas
 * del mismo usuario se descartan (`grupo_insignias_de` sin id las trae todas).
 */
export function insigniaReciente(
  filas: readonly FilaInsignia[],
  athleteId: string,
  hoy: string,
  dias: number = DIAS_DE_INSIGNIA_NUEVA,
): InsigniaReciente | null {
  const desde = sumarDias(hoy, -(dias - 1));
  let mejor: { fila: FilaInsignia; t: number; dia: string } | null = null;
  for (const f of filas) {
    if (f.athlete_id !== athleteId || !esClaveInsignia(f.clave)) continue;
    const dia = diaDe(f.ganada_en);
    if (!dia || dia < desde || dia > hoy) continue;
    const t = Date.parse(f.ganada_en);
    if (!mejor || t > mejor.t) mejor = { fila: f, t, dia };
  }
  if (!mejor) return null;
  const detalle: Record<string, number | string> = {};
  for (const [k, v] of Object.entries(mejor.fila.detalle ?? {})) {
    if (typeof v === "string" || (typeof v === "number" && Number.isFinite(v))) detalle[k] = v;
  }
  return {
    id: mejor.fila.id,
    clave: mejor.fila.clave,
    titulo: tituloDeInsignia(mejor.fila.clave, mejor.fila.periodo),
    detalle,
    dia: mejor.dia,
  };
}

/* ── «Tu grupo» en Hoy ──────────────────────────────────────────────────── */

/** Lo último de los COMPAÑEROS (lo propio no se aplaude): como mucho `n` filas. */
export function lineasDelGrupo(feed: readonly FilaFeed[], n: number = LINEAS_DEL_GRUPO_EN_HOY): FilaFeed[] {
  return feed.filter((f) => !f.es_mio).slice(0, n);
}

/** «AG» de «Ana G.»; «?» si no hay nombre. */
export function inicialesDe(nombre: string): string {
  const letras = nombre
    .split(/\s+/)
    .map((t) => t.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean)
    .map((t) => t[0]!.toUpperCase());
  return letras.slice(0, 2).join("") || "?";
}

/* ── «El grupo hoy» en el detalle del día ───────────────────────────────── */

export interface CompaneroDelDia {
  athleteId: string;
  nombre: string;
  /** El deporte de lo primero que hizo ese día (para el color del avatar). */
  deporte: string | null;
}

/**
 * ¿Se puede saber quién entrenó ese día? Solo de hoy hacia atrás y dentro de
 * la ventana del feed (`diasDelFeed`): un día futuro no tiene nada hecho y el
 * plan de los demás no se comparte.
 */
export function diaConGrupo(dia: string, hoy: string, diasDelFeed: number = PARAMETROS_GRUPO_SOCIAL.diasDelFeed): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia <= hoy && dia >= sumarDias(hoy, -diasDelFeed);
}

/**
 * El cursor para pedir el feed DESDE ese día hacia atrás, en una sola
 * llamada. La clave de `grupo_feed` empieza por el día
 * (`private.grupo_cursor`: «YYYY-MM-DD|<franja>…») y la base pide
 * `clave < p_antes` en orden «C»: «YYYY-MM-DD|~» queda por encima de todo lo
 * de ese día y por debajo de todo lo del siguiente. Para hoy no hace falta
 * (`null`: empieza por lo más nuevo).
 */
export function cursorDesdeElDia(dia: string, hoy: string): string | null {
  return dia >= hoy ? null : `${dia}|~`;
}

/** Los compañeros (no él) con algo HECHO ese día, sin repetir, en el orden del feed. */
export function companerosDelDia(feed: readonly FilaFeed[], dia: string): CompaneroDelDia[] {
  const vistos = new Map<string, CompaneroDelDia>();
  for (const f of feed) {
    if (f.dia !== dia || f.es_mio || f.item_tipo === "insignia") continue;
    if (!vistos.has(f.athlete_id)) vistos.set(f.athlete_id, { athleteId: f.athlete_id, nombre: f.nombre, deporte: f.deporte });
  }
  return [...vistos.values()];
}

/** «Ana G.», «Ana G. y Luis M.», «Ana G., Luis M. y 3 más». */
export function nombresEnFrase(personas: readonly Pick<CompaneroDelDia, "nombre">[], hasta = 2): string {
  const n = personas.map((p) => p.nombre || "Alguien");
  if (n.length <= hasta) return n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}` : (n[0] ?? "");
  return `${n.slice(0, hasta).join(", ")} y ${n.length - hasta} más`;
}

/** El verbo según el día: hoy «han entrenado», antes «entrenaron». */
export function fraseDelGrupoEseDia(personas: readonly Pick<CompaneroDelDia, "nombre">[], dia: string, hoy: string): string {
  const plural = personas.length > 1;
  if (dia === hoy) return plural ? "también han entrenado hoy" : "también ha entrenado hoy";
  return plural ? "también entrenaron ese día" : "también entrenó ese día";
}
