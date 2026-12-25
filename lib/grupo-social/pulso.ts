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

/**
 * Las cifras de la tarjeta: distancia y tiempo, LAS MISMAS que el feed de
 * siempre (`metaDeEntreno`) y las que promete la hoja «Qué compartes». Sin
 * ritmo ni velocidad: se podrían calcular, pero el grupo nunca los ha
 * enseñado y no se añade nada que un miembro no viera ya. Sin distancia,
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
  /** «km», «h», «ses.»: la de la cifra, para las cifras sin anillo. */
  unidad: string;
  /**
   * `cifras`: hay hecho y objetivo; `referencia`: no hay meta y el anillo
   * se mide con el mejor de los 3 meses anteriores (o el récord del grupo),
   * dicho en su pie; `sin_objetivo`: ni meta ni referencia (el anillo no se
   * llena: no se inventa nada); `sin_cifras`: grupo pequeño, la base solo
   * dice si se llegó.
   */
  tipo: "cifras" | "referencia" | "sin_objetivo" | "sin_cifras";
  /** La cifra grande, sin unidad («58»). */
  hecho: string | null;
  /** «/ 70 km»; sin objetivo, la unidad («km», o «km este mes» si no hay con qué medirlo). */
  pie: string;
  /** Sin meta, con qué se mide el anillo: «mejor mes 410» o «récord 560»; si no, `null`. */
  nota: string | null;
  /** De dónde sale esa medida, para la nota de la tarjeta. */
  vara: "meses" | "record" | null;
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
  /** «Bici, ya conseguida», «Carrera, por delante del mes», «Así va el mes». */
  titular: string;
  anillos: Anillo[];
  /** La nota de la tarjeta si algún anillo se mide con una referencia y no con una meta. */
  referencia: string | null;
  /**
   * Cómo se pinta (23-dic-2026, con los datos de un grupo de verdad):
   *  · `anillos`: cada deporte con cifra Y con qué medirla (meta, mejor mes o
   *    récord): la tarjeta Noche con sus anillos;
   *  · `cifras`: hay cifras, pero alguna no tiene con qué medirse: las cifras
   *    solas, sin anillos (un anillo vacío se lee como un cero);
   *  · `fila`: nada que contar todavía (nadie ha sumado, o el grupo es tan
   *    pequeño que la base no da cifras): una línea, sin tarjeta Noche.
   */
  forma: "anillos" | "cifras" | "fila";
}

/** El mes anterior a «YYYY-MM». */
function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * La vara de un anillo sin meta: el mejor «hecho» de ese deporte en los 3
 * meses ANTERIORES (el que va no cuenta), del historial que ya se lee; si no
 * hay, el récord del grupo que trae la propia fila. Nada inventado.
 */
function referenciaDe(fila: FilaMetaMes, historial: readonly FilaMetaMes[]): { valor: number; de: "meses" | "record" } | null {
  const tres = new Set<string>();
  let m = fila.mes.slice(0, 7);
  for (let i = 0; i < 3; i++) tres.add((m = mesAnterior(m)));
  const mejor = Math.max(0, ...historial.filter((h) => h.clave === fila.clave && tres.has(h.mes.slice(0, 7)) && h.hecho != null).map((h) => h.hecho!));
  if (mejor > 0) return { valor: mejor, de: "meses" };
  if (fila.record != null && fila.record > 0) return { valor: fila.record, de: "record" };
  return null;
}

const sinUnidad = (unidad: UnidadMeta, v: number) => formatearMeta(unidad, v).replace(/\s+(km|h|ses\.)$/, "");
const nombreDeUnidad = (unidad: UnidadMeta) => (unidad === "sesiones" ? "ses." : unidad);

function anilloDe(fila: FilaMetaMes, clave: ClaveAnillo, historial: readonly FilaMetaMes[]): Omit<Anillo, "unidad"> {
  const nombre = NOMBRE_DE_META[clave];
  const u = nombreDeUnidad(fila.unidad);
  if (fila.hecho == null) {
    return {
      clave,
      nombre,
      tipo: "sin_cifras",
      hecho: null,
      pie: fila.alcanzada ? "Conseguida" : "Sin cifras",
      nota: null,
      vara: null,
      fraccion: fila.alcanzada ? 1 : 0,
      alcanzada: fila.alcanzada,
      texto: `${nombre}: ${fila.alcanzada ? "meta conseguida" : "sin cifras del grupo"}`,
    };
  }
  if (fila.objetivo == null || !(fila.objetivo > 0)) {
    const ref = referenciaDe(fila, historial);
    if (ref) {
      return {
        clave,
        nombre,
        tipo: "referencia",
        hecho: sinUnidad(fila.unidad, fila.hecho),
        pie: u,
        // Con su unidad: «mejor mes 142 h» (cada cifra lleva la suya).
        nota: `${ref.de === "meses" ? "mejor mes" : "récord"} ${formatearMeta(fila.unidad, ref.valor)}`,
        vara: ref.de,
        fraccion: Math.min(1, Math.max(0, fila.hecho / ref.valor)),
        alcanzada: false,
        texto: `${nombre}: ${formatearMeta(fila.unidad, fila.hecho)} este mes, sin meta; ${
          ref.de === "meses" ? "su mejor mes de los 3 anteriores fue" : "el récord del grupo es"
        } ${formatearMeta(fila.unidad, ref.valor)}`,
      };
    }
    return {
      clave,
      nombre,
      tipo: "sin_objetivo",
      hecho: sinUnidad(fila.unidad, fila.hecho),
      pie: `${u} este mes`,
      nota: null,
      vara: null,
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
    // La unidad junto a cada cifra: «96 h / 150 h», no «96 / 150 h».
    pie: `${u} / ${objetivo}`,
    nota: null,
    vara: null,
    fraccion: Math.min(1, Math.max(0, fila.hecho / fila.objetivo)),
    alcanzada: fila.alcanzada || fila.hecho >= fila.objetivo,
    texto: `${nombre}: ${formatearMeta(fila.unidad, fila.hecho)} de ${objetivo}${fila.alcanzada ? ", meta conseguida" : ""}`,
  };
}

function lista(nombres: string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** La lista al principio de una frase: solo la primera en mayúscula («Carrera y natación»). */
function listaAlEmpezar(nombres: string[]): string {
  const l = lista(nombres.map((n) => n.toLowerCase()));
  return l.charAt(0).toUpperCase() + l.slice(1);
}

/**
 * Los tres anillos del mes (nado, bici y carrera) de `grupo_metas_mes`, o
 * `null` si no llega ninguno de los tres. El Total y la fuerza no tienen
 * anillo: siguen en la hoja de cada meta.
 *
 * Un deporte sin cifra no sale (con menos de `meta_minimo_participantes`
 * OTROS con referencia, la RPC da `hecho`, `objetivo` y `récord` a NULL): en
 * su sitio no se pone una palabra. Si no queda nada sumado, la forma es
 * `fila` y el titular es la frase de esa línea.
 */
export function anillosDelMes(filas: readonly FilaMetaMes[], hoy: string, historial: readonly FilaMetaMes[] = []): Anillos | null {
  const todos = ORDEN_DE_ANILLOS.map((c) => {
    const f = filas.find((x) => x.clave === c);
    return f ? { ...anilloDe(f, c, historial), unidad: nombreDeUnidad(f.unidad) } : null;
  }).filter((a): a is Anillo => a !== null);
  if (todos.length === 0) return null;

  const mes = nombreDelMes(hoy.slice(0, 7));
  const anillos = todos.filter((a) => a.tipo !== "sin_cifras");
  const sumado = anillos.some((a) => (filas.find((x) => x.clave === a.clave)?.hecho ?? 0) > 0);
  if (!sumado) {
    const { dia, dias } = diaDelMes(hoy);
    const conseguidas = todos.filter((a) => a.alcanzada).map((a) => a.nombre);
    const frase =
      conseguidas.length > 0
        ? `${listaAlEmpezar(conseguidas)}, ${conseguidas.length === 1 ? "ya conseguida" : "ya conseguidas"}`
        : anillos.length === 0
          ? `Las cifras de ${mes} se verán cuando más compañeros compartan sus entrenos.`
          : dia <= 7
            ? `${mes.charAt(0).toUpperCase() + mes.slice(1)} acaba de empezar para el grupo.`
            : `El grupo aún no ha sumado nada en ${mes}.`;
    return { mes, dia, dias, titular: frase, anillos: [], referencia: null, forma: "fila" };
  }
  const forma = anillos.every((a) => a.tipo === "cifras" || a.tipo === "referencia") ? "anillos" : "cifras";
  const conVara = anillos.filter((a) => a.tipo === "referencia");
  const referencia =
    conVara.length === 0
      ? null
      : conVara.every((a) => a.vara === "record")
        ? "Sin meta, el anillo se mide con el récord del grupo."
        : conVara.every((a) => a.vara === "meses")
          ? "Sin meta, el anillo se mide con el mejor de los 3 meses anteriores."
          : "Sin meta, el anillo se mide con el mejor de los 3 meses anteriores o, si no lo hay, con el récord del grupo.";

  const { dia, dias } = diaDelMes(hoy);
  const conseguidas = anillos.filter((a) => a.alcanzada).map((a) => a.nombre);
  // El rótulo ya dice el día («Metas de diciembre · día 23 de 31»): el titular no lo repite.
  let titular = "Así va el mes";
  if (conseguidas.length === anillos.length) titular = "Todas conseguidas";
  else if (conseguidas.length > 0) titular = `${listaAlEmpezar(conseguidas)}, ${conseguidas.length === 1 ? "ya conseguida" : "ya conseguidas"}`;
  else {
    const ritmos = ORDEN_DE_ANILLOS.map((c) => {
      const f = filas.find((x) => x.clave === c);
      return f ? { nombre: NOMBRE_DE_META[c], r: ritmoDelMes(f.hecho, f.objetivo, dia, dias) } : null;
    }).filter((x) => x?.r);
    const delante = ritmos.filter((x) => x!.r === "por_delante").map((x) => x!.nombre);
    const alRitmo = ritmos.filter((x) => x!.r === "al_ritmo").map((x) => x!.nombre.toLowerCase());
    const encima = conVara.filter((a) => a.fraccion >= 1).map((a) => a.nombre);
    if (delante.length > 0) titular = `${listaAlEmpezar(delante)}, por delante del mes`;
    else if (alRitmo.length > 0) titular = `Al ritmo en ${lista(alRitmo)}`;
    else if (encima.length > 0) titular = `${listaAlEmpezar(encima)}, por encima de ${conVara.every((a) => a.vara === "record") ? "su récord" : "su mejor mes"}`;
  }
  return { mes, dia, dias, titular, anillos, referencia, forma };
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
