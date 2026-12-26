/**
 * LO QUE SE LEE en `/grupo`: cómo se escribe una tarjeta del feed (deporte,
 * duración, distancia, día y franja), la meta común, y qué quiere decir cada
 * error de las RPC para la pantalla (no es lo mismo «no compartes», «eres
 * menor» que «la consulta falló»: un fallo NUNCA se pinta como «no hay
 * datos»).
 *
 * Las filas llegan de la base ya recortadas a lo que se puede compartir
 * (`contrato.ts`); aquí además se valida su forma antes de pintarla
 * (`filaDeFeed`), y lo que no la tiene se descarta.
 *
 * PURO; lo prueba `pantalla.test.ts`. Lo usan `lib/grupo-social/lecturas.ts`,
 * las acciones de `app/(app)/grupo/actions.ts` y `components/grupo-social/`.
 */

import { formatDistance } from "@/lib/actividades/format";
import { duracionAlMinuto } from "@/lib/duracion";
import {
  motivoDelError,
  type FilaFeed,
  type FilaMeta,
  type FilaMisAjustes,
  type ItemTipo,
} from "@/lib/grupo-social/contrato";
import { esFranja, etiquetaDeFranja, type Franja } from "@/lib/grupo-social/franja";
import { esClaveInsignia, tituloDeInsignia } from "@/lib/grupo-social/insignias";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";
import { sumarDias } from "@/lib/grupo-social/semana";

/* ── Lecturas: qué pasó ─────────────────────────────────────────────────── */

/**
 * El resultado de leer una pieza de `/grupo`. `reciprocidad` = la RPC dijo
 * `sin_consentimiento` (quien no comparte, no ve); `menor` = menor de la edad
 * mínima; `fallo` = cualquier otra cosa (red, RLS, función sin desplegar):
 * se enseña como fallo, con su propio texto.
 */
export type Lectura<T> =
  | { estado: "ok"; datos: T }
  | { estado: "reciprocidad" }
  | { estado: "menor" }
  | { estado: "fallo"; mensaje: string };

/** Un error de PostgREST de estas RPC → la lectura que toca. */
export function lecturaDeError<T>(error: { message?: string | null; code?: string | null }): Lectura<T> {
  const motivo = motivoDelError(error);
  if (motivo === "sin_consentimiento") return { estado: "reciprocidad" };
  if (motivo === "menor") return { estado: "menor" };
  return { estado: "fallo", mensaje: error.message ?? "error desconocido" };
}

/**
 * ¿La función no existe en la base? (`PGRST202` de PostgREST, o `42883` de
 * Postgres). Pasa mientras la migración del grupo no esté aplicada: entonces
 * la pestaña sigue llevando al chat en vez de enseñar un fallo.
 */
export function esFuncionSinDesplegar(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === "PGRST202" || error?.code === "42883";
}

/**
 * ¿La base ha dicho que esa semana no se le deja ver al atleta? (`22023` sin
 * motivo de los conocidos: rankings y meta solo de la semana actual o la
 * anterior). Es un FALLO (Nexo pide siempre la actual), pero con nombre.
 */
export function esSemanaNoPermitida(error: { message?: string | null; code?: string | null } | null | undefined): boolean {
  if (error?.code !== "22023") return false;
  const motivo = motivoDelError(error);
  return motivo === null || /semana/i.test(error.message ?? "");
}

/* ── Consentimiento ─────────────────────────────────────────────────────── */

/**
 * ¿Hay que abrirle la hoja de consentimiento al entrar?
 *  - Nunca contestó (sin versión guardada): sí.
 *  - Consintió con una versión del texto que ya no es la vigente: sí, se le
 *    vuelve a pedir.
 *  - Dijo que no (o lo revocó): NO. Revocar tiene que ser igual de fácil que
 *    consentir, y preguntarle en cada visita sería castigarle por decir que no.
 */
export function hayQuePedirConsentimiento(
  a: Pick<FilaMisAjustes, "consentido_en" | "consentimiento_version">,
  vigente: string = PARAMETROS_GRUPO_SOCIAL.versionConsentimiento,
): boolean {
  if (!a.consentimiento_version) return true;
  return a.consentido_en !== null && a.consentimiento_version !== vigente;
}

/** ¿Comparte algo? (para el texto de la cabecera) */
export function comparteAlgo(a: Pick<FilaMisAjustes, "comparte_entrenos" | "comparte_insignias" | "en_rankings">): boolean {
  return a.comparte_entrenos || a.comparte_insignias || a.en_rankings;
}

/* ── Feed ───────────────────────────────────────────────────────────────── */

const DEPORTES: Record<string, { etiqueta: string; color: string | null }> = {
  natacion: { etiqueta: "Natación", color: "var(--color-discipline-natacion)" },
  ciclismo: { etiqueta: "Ciclismo", color: "var(--color-discipline-ciclismo)" },
  carrera: { etiqueta: "Carrera", color: "var(--color-discipline-carrera)" },
  gimnasio: { etiqueta: "Fuerza", color: null },
};

/** «Natación» y su color de disciplina (`null` = el gris de siempre). */
export function deporteDe(deporte: string | null | undefined): { etiqueta: string; color: string | null } | null {
  if (!deporte) return null;
  return DEPORTES[deporte] ?? { etiqueta: deporte.charAt(0).toUpperCase() + deporte.slice(1), color: null };
}

/** «1:05 h · 10,2 km» (natación en metros); vacío si no hay ninguna de las dos. */
export function metaDeEntreno(f: Pick<FilaFeed, "duracion_s" | "distancia_m" | "deporte">): string {
  const partes: string[] = [];
  if (f.duracion_s != null && f.duracion_s > 0) partes.push(duracionAlMinuto(f.duracion_s));
  if (f.distancia_m != null && f.distancia_m > 0) {
    partes.push(formatDistance(f.distancia_m, f.deporte === "natacion" ? "natacion" : null));
  }
  return partes.join(" · ");
}

const DIA_SEMANA = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** «Hoy por la mañana», «Ayer», «lun 27 oct por la noche» (el día es local, «YYYY-MM-DD»). */
export function diaYFranja(dia: string, franja: Franja | null, hoy: string): string {
  let d: string;
  if (dia === hoy) d = "Hoy";
  else if (dia === sumarDias(hoy, -1)) d = "Ayer";
  else {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
    d = m ? DIA_SEMANA.format(new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, 12))).replace(/[.,]/g, "") : dia;
  }
  const f = etiquetaDeFranja(franja);
  return f ? `${d} ${f}` : d;
}

const FECHA_CORTA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });

/** «ahora», «hace 5 min», «hace 3 h», «27 oct» (para comentarios). */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const min = Math.floor((ahora.getTime() - t) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return FECHA_CORTA.format(new Date(t)).replace(/\./g, "");
}

/** El titular de una insignia del feed: «8 semanas seguidas». */
export function tituloDeItemInsignia(f: Pick<FilaFeed, "insignia_clave" | "insignia_periodo">): string {
  return f.insignia_clave && esClaveInsignia(f.insignia_clave)
    ? tituloDeInsignia(f.insignia_clave, f.insignia_periodo ?? "")
    : "Una insignia";
}

/** «1 aplauso», «2 aplausos», «0 comentarios»: el número con su palabra concordada. */
export function cuantos(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * Un título detrás de «Tu»: la primera letra en minúscula («Carrera» → «tu
 * carrera»), salvo que sea una sigla o empiece por ella («CSS 400», «Z2»): ahí
 * se deja tal cual.
 */
function trasPosesivo(titulo: string): string {
  const [p, q] = [titulo.charAt(0), titulo.charAt(1)];
  const sigla = q !== "" && ((q === q.toUpperCase() && q !== q.toLowerCase()) || /\d/.test(q));
  return sigla ? titulo : p.toLowerCase() + titulo.slice(1);
}

/**
 * Qué es el ítem, dicho de quién es (la hoja de comentarios): lo tuyo con
 * posesivo («Tu carrera», «Tu insignia «8 semanas seguidas»», «Tu entreno») y
 * lo de otro con su nombre («Carrera de Ana G.», ««8 semanas seguidas» de Ana
 * G.»). Nunca «… de ti».
 */
export function queEsDelItem(
  f: Pick<FilaFeed, "item_tipo" | "titulo" | "nombre" | "es_mio" | "insignia_clave" | "insignia_periodo">,
): string {
  if (f.item_tipo === "insignia") {
    const t = tituloDeItemInsignia(f);
    return f.es_mio ? `Tu insignia «${t}»` : `«${t}» de ${f.nombre}`;
  }
  const t = (f.titulo ?? "").replace(/\s+/g, " ").trim();
  if (f.es_mio) return t ? `Tu ${trasPosesivo(t)}` : "Tu entreno";
  return `${t || "El entreno"} de ${f.nombre}`;
}

/** Lo que se nombra en un aviso o una hoja: «tu Rodaje suave», «tu insignia». */
export function nombreDelItem(tipo: ItemTipo, titulo: string | null | undefined): string {
  const t = (titulo ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (tipo === "insignia") return t ? `tu insignia «${t}»` : "tu insignia";
  return t ? `tu ${t}` : "tu entreno";
}

const ITEM_TIPOS: readonly ItemTipo[] = ["sesion", "actividad", "insignia"];

export function esItemTipo(x: unknown): x is ItemTipo {
  return typeof x === "string" && (ITEM_TIPOS as readonly string[]).includes(x);
}

const entero = (x: unknown): number | null => {
  if (x == null) return null;
  const n = typeof x === "number" ? x : Number(x);
  return Number.isFinite(n) ? n : null;
};

/** Una fila cruda de `grupo_feed` → `FilaFeed`, o `null` si no tiene la forma. */
export function filaDeFeed(x: unknown): FilaFeed | null {
  const r = x as Record<string, unknown> | null;
  if (!r || !esItemTipo(r.item_tipo) || typeof r.item_id !== "string" || typeof r.cursor_feed !== "string") return null;
  if (typeof r.athlete_id !== "string" || typeof r.dia !== "string") return null;
  return {
    item_tipo: r.item_tipo,
    item_id: r.item_id,
    athlete_id: r.athlete_id,
    nombre: typeof r.nombre === "string" ? r.nombre : "",
    es_mio: r.es_mio === true,
    deporte: typeof r.deporte === "string" ? r.deporte : null,
    titulo: typeof r.titulo === "string" ? r.titulo : null,
    duracion_s: entero(r.duracion_s),
    distancia_m: entero(r.distancia_m),
    dia: r.dia,
    franja: esFranja(r.franja) ? r.franja : null,
    insignia_clave: esClaveInsignia(r.insignia_clave) ? r.insignia_clave : null,
    insignia_periodo: typeof r.insignia_periodo === "string" ? r.insignia_periodo : null,
    n_aplausos: entero(r.n_aplausos) ?? 0,
    yo_aplaudi: r.yo_aplaudi === true,
    n_comentarios: entero(r.n_comentarios) ?? 0,
    cursor_feed: r.cursor_feed,
  };
}

/** Las filas crudas → las válidas, en el orden de la base. */
export function filasDeFeed(datos: unknown): FilaFeed[] {
  return (Array.isArray(datos) ? datos : []).map(filaDeFeed).filter((f): f is FilaFeed => f !== null);
}

/* ── Meta común ─────────────────────────────────────────────────────────── */

/**
 * La meta como la lee Nexo: la de `contrato.ts` con `participantes` que
 * puede llegar `null` (la base ya no siempre dice cuántos tenían plan: solo
 * cuenta a quien consiente y no enseña cuántos son).
 */
export type MetaLeida = Omit<FilaMeta, "participantes"> & { participantes: number | null };

export type VistaDeMeta =
  | { tipo: "barra"; pct: number; meta: number; alcanzada: boolean; texto: string }
  | { tipo: "sin_cifras"; meta: number; alcanzada: boolean; texto: string }
  | { tipo: "sin_plan"; meta: number; texto: string };

/**
 * La meta de la semana como se pinta. En un grupo pequeño (menos de
 * `metaMinimoParticipantes` con plan) la base NO manda cifras: solo se dice
 * si se alcanzó, para no dejar entrever lo de cada uno. «Nadie tiene plan»
 * solo cuando la base lo dice (`participantes === 0`); con `null` no se sabe
 * y no se afirma.
 */
export function vistaDeMeta(m: MetaLeida): VistaDeMeta {
  const meta = Math.round(m.meta_pct);
  if (m.participantes === 0 && m.pct === null) {
    return { tipo: "sin_plan", meta, texto: "Esta semana aún nadie tiene plan." };
  }
  if (m.pct === null) {
    return {
      tipo: "sin_cifras",
      meta,
      alcanzada: m.alcanzada,
      texto: m.alcanzada ? `El grupo ha llegado a la meta del ${meta} %.` : `Meta del grupo: ${meta} % de lo planificado.`,
    };
  }
  const pct = Math.max(0, Math.round(m.pct));
  return {
    tipo: "barra",
    pct,
    meta,
    alcanzada: m.alcanzada,
    texto: m.alcanzada
      ? `El grupo lleva el ${pct} % de lo planificado. Meta conseguida.`
      : `El grupo lleva el ${pct} % de lo planificado, meta ${meta} %.`,
  };
}

/** Una fila cruda de `grupo_meta_semana` → `MetaLeida`, o `null`. */
export function filaDeMeta(x: unknown): MetaLeida | null {
  const r = (Array.isArray(x) ? x[0] : x) as Record<string, unknown> | null | undefined;
  if (!r || typeof r.semana !== "string") return null;
  return {
    semana: r.semana,
    planificadas: entero(r.planificadas),
    hechas: entero(r.hechas),
    pct: entero(r.pct),
    meta_pct: entero(r.meta_pct) ?? Math.round(PARAMETROS_GRUPO_SOCIAL.metaDelGrupo * 100),
    alcanzada: r.alcanzada === true,
    participantes: entero(r.participantes),
  };
}
