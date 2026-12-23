/**
 * «PULSO»: lo que pinta la pestaña Grupo rediseñada (dirección A del mockup
 * del 23-dic-2026, con los anillos de la B), sacado SOLO de lo que ya leía
 * `/grupo`. Nada de aquí pide datos nuevos ni inventa metas:
 *
 *  · la fila «Hoy» sale del propio feed (`grupo_feed`, ítems de hoy);
 *  · los anillos, de `grupo_metas_mes` (hecho y objetivo de nado, bici y
 *    carrera). Sin objetivo (modo «sin meta» del entrenador) el anillo queda
 *    vacío y se enseña solo el volumen del mes; en un grupo pequeño (la base
 *    no manda cifras) solo se dice si se llegó;
 *  · las cifras de cada tarjeta, de la duración y la distancia del feed;
 *  · el perfil de un compañero, de las páginas del feed ya cargadas (no hay
 *    RPC de perfil): por eso dice «al menos» cuando la semana no está entera.
 *
 * PURO (sin React ni Supabase): lo prueba `pulso.test.ts`.
 */

import type { FilaFeed } from "@/lib/grupo-social/contrato";
import {
  diaDelMes,
  formatearMeta,
  NOMBRE_DE_META,
  nombreDelMes,
  ritmoDelMes,
  type FilaMetaMes,
  type UnidadMeta,
} from "@/lib/grupo-social/metas-mes";
import { vistaDeMeta, type MetaLeida } from "@/lib/grupo-social/pantalla";
import { lunesDe, sumarDias } from "@/lib/grupo-social/semana";

/* ───────────────────────────── La fila «Hoy» ───────────────────────────── */

export interface PersonaDeHoy {
  athleteId: string;
  nombre: string;
  /** El deporte de lo último que hizo hoy (el aro). */
  deporte: string | null;
  esMio: boolean;
  /** Cuántas cosas ha hecho hoy. */
  entrenos: number;
}

/** Quién ha entrenado hoy, del más reciente al más antiguo (una vez cada uno). Las insignias no cuentan. */
export function personasDeHoy(feed: readonly FilaFeed[], hoy: string): PersonaDeHoy[] {
  const porAtleta = new Map<string, PersonaDeHoy>();
  for (const f of feed) {
    if (f.item_tipo === "insignia" || f.dia !== hoy) continue;
    const ya = porAtleta.get(f.athlete_id);
    if (ya) ya.entrenos += 1;
    else porAtleta.set(f.athlete_id, { athleteId: f.athlete_id, nombre: f.nombre, deporte: f.deporte, esMio: f.es_mio, entrenos: 1 });
  }
  return [...porAtleta.values()];
}

/** «Tú y 3 más han entrenado hoy», «Iñaki ha entrenado hoy», «Nadie ha entrenado aún». */
export function fraseDeHoy(personas: readonly PersonaDeHoy[]): string {
  const n = personas.length;
  if (n === 0) return "Nadie ha entrenado aún";
  if (n === 1) return personas[0]!.esMio ? "Has entrenado hoy" : `${nombreCorto(personas[0]!.nombre)} ha entrenado hoy`;
  return `${n} han entrenado hoy`;
}

/** «Iñaki R.» → «Iñaki». */
export function nombreCorto(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

/* ───────────────────────── Las cifras de un entreno ───────────────────────── */

export interface Cifra {
  etiqueta: string;
  valor: string;
  unidad: string | null;
}

const ES1 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ES0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: true });

/** 12612 → «3:30:12»; 2712 → «45:12». */
export function reloj(segundos: number): string {
  const t = Math.max(0, Math.round(segundos));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const dos = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${m}:${dos(s)}`;
}

/** Ritmo en «m:ss» (ritmos de carrera y de nado). */
function ritmo(segundos: number): string {
  const t = Math.round(segundos);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/**
 * Las (hasta) tres cifras de la tarjeta: distancia, tiempo y ritmo o
 * velocidad. Solo lo que se puede calcular con lo que llega: sin distancia,
 * solo el tiempo; sin nada, ninguna (la tarjeta enseña solo el título).
 */
export function cifrasDeEntreno(f: Pick<FilaFeed, "duracion_s" | "distancia_m" | "deporte">): Cifra[] {
  const dur = f.duracion_s != null && f.duracion_s > 0 ? f.duracion_s : null;
  const dist = f.distancia_m != null && f.distancia_m > 0 ? f.distancia_m : null;
  const out: Cifra[] = [];
  if (dist != null) {
    out.push(
      f.deporte === "natacion"
        ? { etiqueta: "Distancia", valor: ES0.format(Math.round(dist)), unidad: "m" }
        : { etiqueta: "Distancia", valor: ES1.format(dist / 1000), unidad: "km" },
    );
  }
  if (dur != null) out.push({ etiqueta: "Tiempo", valor: reloj(dur), unidad: null });
  if (dur != null && dist != null) {
    if (f.deporte === "natacion") out.push({ etiqueta: "Ritmo", valor: ritmo((dur / dist) * 100), unidad: "/100 m" });
    else if (f.deporte === "carrera") out.push({ etiqueta: "Ritmo", valor: ritmo(dur / (dist / 1000)), unidad: "/km" });
    else if (f.deporte === "ciclismo") out.push({ etiqueta: "Velocidad", valor: ES1.format(dist / 1000 / (dur / 3600)), unidad: "km/h" });
  }
  return out;
}

/** Texto para lectores de pantalla: «Distancia 96,4 km, tiempo 3:30:12». */
export function textoDeCifras(cifras: readonly Cifra[]): string {
  return cifras.map((c) => `${c.etiqueta} ${c.valor}${c.unidad ? ` ${c.unidad}` : ""}`).join(", ");
}

/* ───────────────────────────── Los anillos ───────────────────────────── */

export type ClaveAnillo = "natacion" | "ciclismo" | "carrera";

/** De fuera a dentro, como en la B: bici (el volumen grande), carrera y nado. */
export const ORDEN_DE_ANILLOS: readonly ClaveAnillo[] = ["ciclismo", "carrera", "natacion"];

export interface Anillo {
  clave: ClaveAnillo;
  nombre: string;
  /**
   * `cifras`: hay hecho y objetivo; `sin_objetivo`: hay volumen pero el
   * entrenador no puso meta (el anillo no se llena: no se inventa una);
   * `sin_cifras`: grupo pequeño, la base solo dice si se llegó.
   */
  tipo: "cifras" | "sin_objetivo" | "sin_cifras";
  /** La cifra grande, sin unidad («58»). */
  hecho: string | null;
  /** «/ 70 km», o la unidad sola si no hay objetivo («km este mes»). */
  pie: string;
  /** 0-1: lo que se pinta del anillo. */
  fraccion: number;
  alcanzada: boolean;
  /** Para lectores de pantalla. */
  texto: string;
}

export interface Anillos {
  /** «diciembre». */
  mes: string;
  dia: number;
  dias: number;
  /** «Bici, ya conseguida», «Carrera, por delante del mes», «Día 23 de 31». */
  titular: string;
  anillos: Anillo[];
}

const sinUnidad = (unidad: UnidadMeta, v: number) => formatearMeta(unidad, v).replace(/\s+(km|h|ses\.)$/, "");
const nombreDeUnidad = (unidad: UnidadMeta) => (unidad === "sesiones" ? "ses." : unidad);

function anilloDe(fila: FilaMetaMes, clave: ClaveAnillo): Anillo {
  const nombre = NOMBRE_DE_META[clave];
  const u = nombreDeUnidad(fila.unidad);
  if (fila.hecho == null) {
    return {
      clave,
      nombre,
      tipo: "sin_cifras",
      hecho: null,
      pie: fila.alcanzada ? "Conseguida" : "En marcha",
      fraccion: fila.alcanzada ? 1 : 0,
      alcanzada: fila.alcanzada,
      texto: `${nombre}: ${fila.alcanzada ? "meta conseguida" : "en marcha"}`,
    };
  }
  if (fila.objetivo == null || !(fila.objetivo > 0)) {
    return {
      clave,
      nombre,
      tipo: "sin_objetivo",
      hecho: sinUnidad(fila.unidad, fila.hecho),
      pie: `${u} este mes`,
      fraccion: 0,
      alcanzada: false,
      texto: `${nombre}: ${formatearMeta(fila.unidad, fila.hecho)} este mes, sin meta`,
    };
  }
  const hecho = sinUnidad(fila.unidad, fila.hecho);
  const objetivo = formatearMeta(fila.unidad, fila.objetivo);
  return {
    clave,
    nombre,
    tipo: "cifras",
    hecho,
    pie: `/ ${objetivo}`,
    fraccion: Math.min(1, Math.max(0, fila.hecho / fila.objetivo)),
    alcanzada: fila.alcanzada || fila.hecho >= fila.objetivo,
    texto: `${nombre}: ${formatearMeta(fila.unidad, fila.hecho)} de ${objetivo}${fila.alcanzada ? ", meta conseguida" : ""}`,
  };
}

function lista(nombres: string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/**
 * Los tres anillos del mes (nado, bici y carrera) de `grupo_metas_mes`, o
 * `null` si no llega ninguno de los tres. El Total y la fuerza no tienen
 * anillo: siguen en la hoja de cada meta.
 */
export function anillosDelMes(filas: readonly FilaMetaMes[], hoy: string): Anillos | null {
  const anillos = ORDEN_DE_ANILLOS.map((c) => {
    const f = filas.find((x) => x.clave === c);
    return f ? anilloDe(f, c) : null;
  }).filter((a): a is Anillo => a !== null);
  if (anillos.length === 0) return null;

  const { dia, dias } = diaDelMes(hoy);
  const conseguidas = anillos.filter((a) => a.alcanzada).map((a) => a.nombre);
  let titular = `Día ${dia} de ${dias}`;
  if (conseguidas.length === anillos.length) titular = "Todas conseguidas";
  else if (conseguidas.length > 0) titular = `${lista(conseguidas)}, ${conseguidas.length === 1 ? "ya conseguida" : "ya conseguidas"}`;
  else {
    const ritmos = ORDEN_DE_ANILLOS.map((c) => {
      const f = filas.find((x) => x.clave === c);
      return f ? { nombre: NOMBRE_DE_META[c], r: ritmoDelMes(f.hecho, f.objetivo, dia, dias) } : null;
    }).filter((x) => x?.r);
    const delante = ritmos.filter((x) => x!.r === "por_delante").map((x) => x!.nombre);
    const alRitmo = ritmos.filter((x) => x!.r === "al_ritmo").map((x) => x!.nombre.toLowerCase());
    if (delante.length > 0) titular = `${lista(delante)}, por delante del mes`;
    else if (alRitmo.length > 0) titular = `Al ritmo en ${lista(alRitmo)}`;
  }
  return { mes: nombreDelMes(hoy.slice(0, 7)), dia, dias, titular, anillos };
}

/** El pie de la tarjeta: la semana del grupo («64 %», «meta 80 %»), o `null` si no hay. */
export function pieDeSemana(meta: MetaLeida | null): { valor: string | null; detalle: string; texto: string } | null {
  if (!meta) return null;
  const v = vistaDeMeta(meta);
  if (v.tipo === "barra") {
    return { valor: `${v.pct} %`, detalle: v.alcanzada ? "meta conseguida" : `meta ${v.meta} %`, texto: v.texto };
  }
  if (v.tipo === "sin_cifras") return { valor: null, detalle: v.alcanzada ? "Meta conseguida" : `Meta ${v.meta} %`, texto: v.texto };
  return { valor: null, detalle: "Aún nadie tiene plan", texto: v.texto };
}

/* ───────────────────────────── El perfil ───────────────────────────── */

export interface DiaDelPerfil {
  /** «L», «M», «X»… */
  letra: string;
  dia: string;
  segundos: number;
  /** El deporte con más tiempo ese día (el color de la barra). */
  deporte: string | null;
}

export interface Perfil {
  athleteId: string;
  nombre: string;
  esMio: boolean;
  /** El deporte que más repite en lo cargado. */
  deporte: string | null;
  semana: {
    entrenos: number;
    segundos: number;
    dias: DiaDelPerfil[];
    /** `false` si el feed cargado no llega al lunes: las cifras son «al menos». */
    completa: boolean;
  };
  ultimos: FilaFeed[];
  insignias: FilaFeed[];
}

const LETRAS = ["L", "M", "X", "J", "V", "S", "D"];

/**
 * El perfil de un compañero con lo que ya hay en pantalla (las páginas del
 * feed cargadas): su semana, sus últimos entrenos y sus insignias del feed.
 * `hayMas`: si el feed tiene más páginas (para saber si la semana está entera).
 */
export function perfilDesdeFeed(feed: readonly FilaFeed[], athleteId: string, hoy: string, hayMas: boolean): Perfil | null {
  const suyos = feed.filter((f) => f.athlete_id === athleteId);
  const primero = suyos[0];
  if (!primero) return null;
  const entrenos = suyos.filter((f) => f.item_tipo !== "insignia");

  const veces = new Map<string, number>();
  for (const f of entrenos) if (f.deporte) veces.set(f.deporte, (veces.get(f.deporte) ?? 0) + 1);
  const deporte = [...veces.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const lunes = lunesDe(hoy);
  const dias: DiaDelPerfil[] = LETRAS.map((letra, i) => {
    const dia = sumarDias(lunes, i);
    const delDia = entrenos.filter((f) => f.dia === dia);
    const porDeporte = new Map<string, number>();
    for (const f of delDia) porDeporte.set(f.deporte ?? "", (porDeporte.get(f.deporte ?? "") ?? 0) + (f.duracion_s ?? 0));
    const top = [...porDeporte.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return { letra, dia, segundos: delDia.reduce((s, f) => s + (f.duracion_s ?? 0), 0), deporte: top ? top : null };
  });
  const deEstaSemana = entrenos.filter((f) => f.dia >= lunes && f.dia <= hoy);
  const masViejo = feed[feed.length - 1]?.dia ?? hoy;

  return {
    athleteId,
    nombre: primero.nombre,
    esMio: primero.es_mio,
    deporte,
    semana: {
      entrenos: deEstaSemana.length,
      segundos: deEstaSemana.reduce((s, f) => s + (f.duracion_s ?? 0), 0),
      dias,
      completa: !hayMas || masViejo < lunes,
    },
    ultimos: entrenos.slice(0, 5),
    insignias: suyos.filter((f) => f.item_tipo === "insignia").slice(0, 3),
  };
}

/** 35280 → «9 h 48»; 2700 → «45 min». */
export function horasYMinutos(segundos: number): string {
  const t = Math.round(segundos / 60);
  const h = Math.floor(t / 60);
  const m = t % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/* ───────────────────────────── Claves ───────────────────────────── */

export const claveDeItem = (f: Pick<FilaFeed, "item_tipo" | "item_id">) => `${f.item_tipo}:${f.item_id}`;

/** Los nombres de los elementos compartidos de la pestaña (únicos en la pantalla). */
export const nombreCompartidoGrupo = {
  miembro: (athleteId: string) => `grupo-miembro-${athleteId}`,
  autor: (clave: string) => `grupo-autor-${clave.replace(/[^a-zA-Z0-9-]/g, "-")}`,
  titulo: (clave: string) => `grupo-titulo-${clave.replace(/[^a-zA-Z0-9-]/g, "-")}`,
};
