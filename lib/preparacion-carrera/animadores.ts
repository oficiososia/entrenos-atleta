/**
 * LA PÁGINA PARA QUIEN TE ANIMA (F6 de entrenos-online/docs/specs/preparar-carrera/
 * PROPUESTA-MEJORAS-2026-11-30.md): lo que ve la familia o un amigo con el enlace que
 * comparte el atleta (`app/animar/[ficha]`): dónde y a qué hora verle. Puro.
 *
 *   · `paginaDelAnimador` — lee lo que devuelve la base
 *     (`informe_carrera_animadores_ver`, migración 45 de entrenos-online) y lo deja
 *     listo para pintar; lo mal formado se cae, nunca se adivina.
 *   · `entradaDelMapaDelAnimador` — lo que piden los mapas del recorrido
 *     (`leerMapasDelInforme`, que se REUSA tal cual): sin puestos, sin sitios del
 *     entorno, sin viento y con solo la salida, la meta y los puntos de encuentro.
 *   · `resultadoDeCrear` — lo que contesta la base al crear el enlace.
 *
 * LA MINIMIZACIÓN ESTÁ EN LA BASE: la RPC ya solo trae la carrera, SU salida (la
 * hora y el número de su oleada), los pasos del plan aprobado (km y hora), la
 * salida, la meta y el encuentro. Aquí se vuelve a filtrar (si la base algún día
 * trae de más, no se pinta): ni salud, ni peso, ni tomas, ni el nombre del atleta.
 *
 * Lo llaman `animadores-queries.ts`, la página pública y la de Nexo que crea y quita
 * el enlace (`app/informe-carrera/[id]/animadores`). Test al lado.
 */

import { fmtHoraDelPaso, type PasoDelRitmo } from "./estrategia-de-ritmo";
import { enlaceSeguro } from "./logistica";
import { fmtEntre, fmtReloj } from "./rango";

/** Las RPC de la migración 45 de entrenos-online (un sitio). */
export const RPC_ANIMADORES = {
  crear: "informe_carrera_animadores_crear",
  quitar: "informe_carrera_animadores_quitar",
  /** Servidor, secreto `preparar_carrera`. */
  ver: "informe_carrera_animadores_ver",
} as const;

/** La tabla (solo lectura del atleta, por la RLS; sin la huella). */
export const TABLA_ANIMADORES = "informes_carrera_animadores";

/** La ficha del enlace: 64 hex, como la del enlace personal. */
export const FICHA_DEL_ANIMADOR = /^[0-9a-f]{64}$/;

/** La ruta pública del enlace. */
export const rutaDelAnimador = (ficha: string) => `/animar/${ficha}`;

const ES_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOPE_DE_TEXTO = 200;

/** Un paso del plan aprobado, tal como lo ve quien anima. */
export interface PasoParaAnimar {
  km: number;
  tipo: PasoDelRitmo["tipo"];
  /** «09:53–09:54», hora local de la carrera; null sin hora de salida. */
  hora: string | null;
  /** «0:28:00–0:29:00» desde SU salida (para cuando no hay hora). */
  desdeLaSalida: string | null;
}

export interface SitioParaAnimar {
  /** «A», «B»… (encuentro) o null. */
  letra: string | null;
  lugar: string;
  situado: boolean;
}

export interface HechoParaAnimar {
  texto: string;
  url: string;
}

export interface PaginaDelAnimador {
  carrera: {
    clave: string;
    edicion: number;
    nombre: string;
    /** YYYY-MM-DD. */
    fecha: string | null;
    ciudad: string | null;
    distancia: string | null;
    /** Para el seguimiento en directo de la organización (si lo da). */
    web: string | null;
  };
  triatlon: boolean;
  salida: {
    /** «09:25»: la de SU oleada, o la oficial. */
    hora: string | null;
    /** Su oleada (número); null si la carrera no sale por oleadas. */
    oleada: number | null;
    /** La oficial (la primera oleada), para «la carrera sale a las 08:15». */
    oficial: string | null;
    lugar: string | null;
  };
  /** Los pasos de en medio (cada 5 km y la media), sin la meta. */
  pasos: PasoParaAnimar[];
  meta: { lugar: string | null; paso: PasoParaAnimar | null };
  encuentro: SitioParaAnimar[];
  /** Cómo llegar (transporte, cortes) y el encuentro tras la meta: hechos de la organización con su fuente. */
  hechos: HechoParaAnimar[];
  /** ISO: cuándo deja de funcionar el enlace (00:00 del D+3, hora de Madrid). */
  caduca: string;
  /** Lo que piden los mapas (`entradaDelMapaDelAnimador`). */
  mapa: EntradaDelMapaDelAnimador;
}

type Crudo = Record<string, unknown>;
const obj = (v: unknown): Crudo | null => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Crudo) : null);
const texto = (v: unknown, tope = TOPE_DE_TEXTO): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t !== "" && t.length <= tope ? t : null;
};
const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const hora = (v: unknown): string | null => (typeof v === "string" && ES_HORA.test(v) ? v : null);
const fecha = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Un punto con nombre de la logística (salida, meta o encuentro), solo lo que pinta el mapa. */
interface PuntoCrudo {
  lugar: string | null;
  lat: number | null;
  lon: number | null;
}
const punto = (v: unknown): PuntoCrudo | null => {
  const o = obj(v);
  if (!o) return null;
  const lat = numero(o.lat);
  const lon = numero(o.lon);
  const situado = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  return { lugar: texto(o.lugar), lat: situado ? lat : null, lon: situado ? lon : null };
};

/** Un paso del plan, tal cual lo guardó el motor (`pasosDelRitmo`); mal formado, fuera. */
export function pasoParaAnimar(v: unknown): PasoParaAnimar | null {
  const o = obj(v);
  if (!o) return null;
  const km = numero(o.km);
  const tipo = o.tipo === "km" || o.tipo === "media" || o.tipo === "meta" ? o.tipo : null;
  if (km === null || km <= 0 || km > 500 || !tipo) return null;
  const h = obj(o.hora);
  const desde = hora(h?.desde);
  const hasta = hora(h?.hasta);
  const t = obj(o.tiempo_s);
  const rapido = numero(t?.rapido);
  const lento = numero(t?.lento);
  const tiempos = rapido !== null && lento !== null && rapido > 0 && lento >= rapido;
  return {
    km,
    tipo,
    hora: desde && hasta ? fmtHoraDelPaso({ hora: { desde, hasta } }) : null,
    desdeLaSalida: tiempos ? fmtEntre(fmtReloj(rapido), fmtReloj(lento)) : null,
  };
}

/** Los hechos de la organización: texto corto y su fuente https. */
const hechos = (v: unknown, temas: readonly string[]): HechoParaAnimar[] =>
  (Array.isArray(v) ? v : []).flatMap((x) => {
    const o = obj(x);
    const t = texto(o?.texto);
    const url = enlaceSeguro(o?.url);
    return o && typeof o.tema === "string" && temas.includes(o.tema) && t && url ? [{ texto: t, url }] : [];
  });

/** Lo que pinta la página, de lo que devuelve `informe_carrera_animadores_ver`; null si no trae lo mínimo. */
export function paginaDelAnimador(crudo: unknown): PaginaDelAnimador | null {
  const r = obj(crudo);
  const c = obj(r?.carrera);
  const clave = texto(c?.clave, 80);
  const edicion = numero(c?.edicion);
  const nombre = texto(c?.nombre);
  const caduca = typeof r?.caduca_at === "string" && Number.isFinite(Date.parse(r.caduca_at)) ? new Date(r.caduca_at).toISOString() : null;
  if (!r || !c || !clave || !/^[a-z0-9-]+$/.test(clave) || edicion === null || !nombre || !caduca) return null;

  const l = obj(r.logistica) ?? {};
  const salida = punto(l.salida);
  const meta = punto(l.meta);
  const enc = obj(l.encuentro);
  const puntosDeEncuentro = (Array.isArray(enc?.puntos) ? enc.puntos : []).flatMap((x) => {
    const p = punto(x);
    const letra = texto(obj(x)?.nombre, 3);
    return p?.lugar ? [{ letra, lugar: p.lugar, situado: p.lat !== null, lat: p.lat, lon: p.lon }] : [];
  });

  const s = obj(r.salida) ?? {};
  const oleada = obj(s.oleada);
  const n = numero(oleada?.n);
  const todos = (Array.isArray(r.pasos) ? r.pasos : []).map(pasoParaAnimar).filter((p): p is PasoParaAnimar => p !== null).sort((a, b) => a.km - b.km);
  const pasoDeMeta = todos.find((p) => p.tipo === "meta") ?? null;
  const recorrido = obj(c.recorrido);
  const distancia = (t: "bici" | "carrera") => {
    const m = numero(obj(recorrido?.[t])?.distancia_m);
    return m !== null && m > 0 ? { distancia_m: m } : null;
  };
  const triatlon = r.triatlon === true;

  return {
    carrera: {
      clave,
      edicion,
      nombre,
      fecha: fecha(c.fecha) ?? fecha(r.fecha_carrera),
      ciudad: texto(c.ciudad),
      distancia: texto(c.distancia_oficial, 60),
      web: enlaceSeguro(c.web_oficial),
    },
    triatlon,
    salida: {
      hora: hora(s.hora) ?? hora(c.hora_salida),
      oleada: n !== null && Number.isInteger(n) && n > 0 && n < 100 ? n : null,
      oficial: hora(s.oficial) ?? hora(c.hora_salida),
      lugar: salida?.lugar ?? null,
    },
    pasos: todos.filter((p) => p.tipo !== "meta"),
    meta: { lugar: meta?.lugar ?? null, paso: pasoDeMeta },
    encuentro: puntosDeEncuentro.map(({ letra, lugar, situado }) => ({ letra, lugar, situado })),
    hechos: [...hechos(l.llegada, ["transporte", "cortes"]), ...hechos(l.tras_la_meta, ["encuentro"])],
    caduca,
    mapa: {
      clave,
      edicion,
      triatlon,
      logistica: {
        salida: salida && salida.lat !== null ? salida : null,
        meta: meta && meta.lat !== null ? meta : null,
        encuentro: { puntos: puntosDeEncuentro.filter((p) => p.situado).map((p) => ({ nombre: p.letra ?? "", lugar: p.lugar, lat: p.lat, lon: p.lon })) },
      },
      recorrido: { bici: distancia("bici"), carrera: distancia("carrera") },
      avituallamientos: null,
      lugares: null,
    },
  };
}

/**
 * Lo que piden los mapas del recorrido (`leerMapasDelInforme` de
 * `mapa/mapa-base-queries.ts`): la carrera del catálogo y, de la versión entregada,
 * SOLO la salida, la meta y los puntos de encuentro situados. Sin puestos (no hacen
 * falta para animar), sin los sitios del entorno y sin el viento ni el ritmo.
 */
export interface EntradaDelMapaDelAnimador {
  clave: string;
  edicion: number;
  triatlon: boolean;
  logistica: {
    salida: PuntoCrudo | null;
    meta: PuntoCrudo | null;
    encuentro: { puntos: Array<{ nombre: string; lugar: string; lat: number | null; lon: number | null }> };
  };
  recorrido: { bici: { distancia_m: number } | null; carrera: { distancia_m: number } | null };
  avituallamientos: null;
  lugares: null;
}

/* ── Crear el enlace (el atleta) ───────────────────────────────────────── */

export type ResultadoDeCrear =
  | { ok: true; ficha: string; caduca: string }
  | { ok: false; motivo: "sin_entregar" | "sin_fecha" | "pasada" | "demasiadas" | "sin_activar" | "no_es_tuyo" | "error" };

/** Lo que contesta `informe_carrera_animadores_crear`. Puro. */
export function resultadoDeCrear(data: unknown): ResultadoDeCrear {
  const o = obj(data);
  if (o?.resultado === "ok" && typeof o.ficha === "string" && FICHA_DEL_ANIMADOR.test(o.ficha) && typeof o.caduca_at === "string" && Number.isFinite(Date.parse(o.caduca_at)))
    return { ok: true, ficha: o.ficha, caduca: new Date(o.caduca_at).toISOString() };
  const motivo = o?.resultado;
  if (motivo === "sin_entregar" || motivo === "sin_fecha" || motivo === "pasada" || motivo === "demasiadas") return { ok: false, motivo };
  return { ok: false, motivo: "error" };
}

/** Lo que se le dice al atleta si no se pudo crear. */
export const TEXTO_SIN_ENLACE: Record<Exclude<ResultadoDeCrear, { ok: true }>["motivo"], string> = {
  sin_entregar: "Tu entrenador aún no te ha entregado el plan: el enlace sale de lo que él aprueba.",
  sin_fecha: "La carrera no tiene fecha: sin ella no se puede saber cuándo caduca el enlace.",
  pasada: "La carrera ya pasó: el enlace solo vale hasta dos días después.",
  demasiadas: "Has creado muchos enlaces hoy. Prueba mañana.",
  sin_activar: "Esto aún no está activado. Prueba más tarde.",
  no_es_tuyo: "No hemos encontrado tu plan.",
  error: "No se ha podido crear. Prueba otra vez en un rato.",
};

/** «hasta el martes 8 de diciembre», del ISO de caducidad (00:00 del D+3 en Madrid → el D+2). */
export function fmtCaduca(iso: string): string {
  const fin = new Date(Date.parse(iso) - 60_000);
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(fin);
}

/** «km 5», «Media (km 21,1)», «Meta (km 42,2)». */
export function etiquetaDelPunto(p: Pick<PasoParaAnimar, "km" | "tipo">): string {
  const km = String(Math.round(p.km * 10) / 10).replace(".", ",");
  return p.tipo === "km" ? `km ${km}` : `${p.tipo === "media" ? "Media" : "Meta"} · km ${km}`;
}

/**
 * Para decir ANTES de crear el enlace hasta cuándo valdría: un instante del D+2 (a
 * mediodía UTC, que en España es siempre el D+2) que `fmtCaduca` escribe. Solo para
 * pintar: la caducidad de verdad la pone la base. null sin fecha.
 */
export function caducariaDeLaFecha(fechaCarrera: string | null): string | null {
  if (!fechaCarrera || !/^\d{4}-\d{2}-\d{2}$/.test(fechaCarrera)) return null;
  const t = Date.parse(`${fechaCarrera}T12:00:00Z`);
  return Number.isFinite(t) ? new Date(t + 2 * 86_400_000).toISOString() : null;
}
