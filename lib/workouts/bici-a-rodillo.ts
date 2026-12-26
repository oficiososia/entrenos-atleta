/**
 * bici-a-rodillo.ts — DE LA BICI EN LA CALLE A LA BICI EN RODILLO (encargo del
 * 21-dic-2026). PURO: entra el árbol de pasos que ya usa Nexo
 * (`WorkoutStructure`, `structure.ts`) y sale otro árbol para hacerlo en
 * rodillo, con su resumen «antes / después» para el atleta.
 *
 * LAS REGLAS Y SUS FUENTES están en `docs/bici-a-rodillo.md`; cada bloque de
 * aquí cita su apartado (§). Las cifras discutibles son `REGLAS_DEL_RODILLO`, y
 * se pueden cambiar sin tocar el código (segundo argumento).
 *
 * No lee el texto del entrenador como pasos (eso es `parser.ts`): sus notas
 * solo se miran para saber el terreno (cuesta, bajada, llano) y si la sesión
 * no tiene sentido en rodillo (técnica, grupo…).
 *
 * Nada de aquí cambia la ZONA de un paso. Como mucho, mueve su objetivo dentro
 * de su misma banda (§2.4).
 */

import { estimatePlannedTss } from "@/lib/actividades/metrics";
import { VELOCIDAD_BICI_KMH, VELOCIDAD_BICI_SUBIDA_KMH } from "@/lib/donde-hacerlo/sesion";
import { duracionAlMinuto } from "@/lib/duracion";
import type { Step, Target, WorkoutStructure } from "@/lib/workouts/structure";
import { ZONAS_POR_DEPORTE } from "@/lib/zones";

/* -------------------------------------------------------------------------- */
/* Reglas (docs/bici-a-rodillo.md §8)                                         */
/* -------------------------------------------------------------------------- */

export type Terreno = "llano" | "mixto" | "montana";

export interface ReglasDelRodillo {
  /** §2.1 Fracción del tiempo de la calle que se va sin pedalear, por terreno. */
  FRACCION_SIN_PEDALEAR: Readonly<Record<Terreno, number>>;
  /** §2.1 Un tramo de rodaje de MÁS de esto se acorta (y uno de hasta esto, como un calentamiento, no). */
  TRAMO_LARGO_S: number;
  /** §2.2 Lo máximo que dura una sesión en rodillo. */
  TECHO_RODILLO_S: number;
  /** §2.2 Lo mínimo que se deja de un tramo de rodaje al recortar por el techo. */
  RODAJE_MINIMO_S: number;
  /** §2.4 Con techo, el rodaje en la mitad alta de su misma zona. */
  SUBIR_DENTRO_DE_LA_ZONA: boolean;
  /** §3.1 Factor sobre los % del umbral en rodillo (1 = no se tocan). */
  AJUSTE_POTENCIA_RODILLO: number;
  /** §3.2 Sin potencia, desde qué duración un paso se hace por pulso. */
  PASO_MIN_PULSO_S: number;
  /** §4.1 La bajada en rodillo: igual al esfuerzo anterior, entre estos dos. */
  RECUPERACION_DE_BAJADA_MIN_S: number;
  RECUPERACION_DE_BAJADA_MAX_S: number;
  /** §4.1 Cómo se hace una cuesta en un rodillo sin pendiente. */
  CADENCIA_DE_CUESTA: string;
  /** §4.4 Bloques con cadencia alta o de pie en los rodajes largos. */
  VARIEDAD_EN_RODAJES: boolean;
  BLOQUE_DE_VARIEDAD_S: number;
  CAMBIO_DE_VARIEDAD_S: number;
  RODAJE_CON_VARIEDAD_DESDE_S: number;
  CADENCIA_ALTA: string;
}

export const REGLAS_DEL_RODILLO: ReglasDelRodillo = {
  FRACCION_SIN_PEDALEAR: { llano: 0.1, mixto: 0.15, montana: 0.2 },
  TRAMO_LARGO_S: 20 * 60,
  TECHO_RODILLO_S: 150 * 60,
  RODAJE_MINIMO_S: 10 * 60,
  SUBIR_DENTRO_DE_LA_ZONA: true,
  AJUSTE_POTENCIA_RODILLO: 1,
  PASO_MIN_PULSO_S: 3 * 60,
  RECUPERACION_DE_BAJADA_MIN_S: 60,
  RECUPERACION_DE_BAJADA_MAX_S: 5 * 60,
  CADENCIA_DE_CUESTA: "70-80 rpm",
  VARIEDAD_EN_RODAJES: true,
  BLOQUE_DE_VARIEDAD_S: 10 * 60,
  CAMBIO_DE_VARIEDAD_S: 60,
  RODAJE_CON_VARIEDAD_DESDE_S: 40 * 60,
  CADENCIA_ALTA: "100-110 rpm",
};

/* -------------------------------------------------------------------------- */
/* Entrada y salida                                                           */
/* -------------------------------------------------------------------------- */

export interface EntradaRodillo {
  /** El árbol de la sesión de bici (`workouts.structure`). */
  structure: WorkoutStructure | null | undefined;
  /** `workouts.structure_status`: con `partial`, parte de la sesión va en texto. */
  estado?: "parsed" | "partial" | "manual" | "unparsed" | null;
  /** Lo escrito por el entrenador: solo se mira el terreno y si se puede convertir. */
  textos?: { titulo?: string | null; descripcion?: string | null; notas?: string | null };
  /** ¿Mide potencia en el rodillo (potenciómetro o rodillo inteligente)? */
  conPotencia: boolean;
  /** Duración planificada de la sesión, para las que van por sensaciones (§4.2). */
  duracionPlanificadaS?: number | null;
}

export type MotivoSinConvertir = "tecnica" | "grupo" | "simulacion" | "fuera_de_carretera" | "sensaciones" | "vacia";

/** §5 Lo que lee el atleta cuando la sesión no se pasa a rodillo. */
export const EXPLICACION_SIN_CONVERTIR: Readonly<Record<MotivoSinConvertir, string>> = {
  tecnica: "Es una sesión de técnica en la calle: en rodillo no se entrena. Si no puedes salir, habla con tu entrenador.",
  grupo: "Es una salida en grupo: lo que se entrena es ir en grupo. En rodillo sería otra sesión: pregúntale a tu entrenador.",
  simulacion: "Es una simulación de carrera con bajadas: en rodillo se pierde lo que se ensaya.",
  fuera_de_carretera: "Es una sesión fuera de carretera: no se pasa a rodillo.",
  sensaciones: "Esta sesión va por sensaciones: pregúntale a tu entrenador cómo hacerla en rodillo.",
  vacia: "No hay pasos que pasar a rodillo.",
};

export interface CifrasDeLaSesion {
  duracionS: number;
  tss: number | null;
  /** En la calle: hay bajadas sin medida, que no suman a `duracionS`. */
  conBajadas: boolean;
}

export interface SinConvertir {
  convertible: false;
  motivo: MotivoSinConvertir;
  explicacion: string;
}

export interface Convertida {
  convertible: true;
  structure: WorkoutStructure;
  /** La estructura la propusimos nosotros (sesión por sensaciones, §4.2). */
  propuesta: boolean;
  terreno: Terreno;
  calle: CifrasDeLaSesion;
  rodillo: CifrasDeLaSesion;
  /** % del trabajo de pedaleo de la calle que se hace en rodillo (100 sin techo). */
  trabajoPct: number;
  /** Se recortó por `TECHO_RODILLO_S`. */
  techo: boolean;
  /** Una o dos líneas para el atleta. */
  resumen: string[];
  /** Consejos para hacerla bien (ventilador, deriva, ERG…). */
  avisos: string[];
}

export type ResultadoRodillo = SinConvertir | Convertida;

/* -------------------------------------------------------------------------- */
/* Lectura de las notas                                                       */
/* -------------------------------------------------------------------------- */

function normalizar(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function textosDelArbol(steps: readonly Step[], out: string[]): void {
  for (const s of steps) {
    if (s.note) out.push(s.note);
    for (const t of [s.target, s.ramp_from, s.ramp_to]) if (t?.modifier) out.push(t.modifier);
    if (s.children) textosDelArbol(s.children, out);
  }
}

const RE_TECNICA = /tecnica de (bajada|descenso|curvas?|conduccion)|(descensos?|bajadas?) tecnic|\btrazar\b|\btrazada/;
const RE_GRUPO = /grupeta|salida en grupo|\ben grupo\b|con el club|\ba rueda\b|drafting|peloton/;
const RE_SIMULACION = /simulacion|simulacro/;
const RE_DESCENSO = /bajada|descenso/;
const RE_FUERA = /\b(btt|mtb|gravel)\b/;
const RE_INTENSIDAD = /\bp?z[3-8]\b|series|tempo|fuerte|umbral|intervalo|sprint|cambios de ritmo|a tope|vo2|\b\d+ ?x ?\d/;
const RE_MONTANA = /puerto|cuesta|subida|subiendo|bajada|descenso|desnivel/;
const RE_LLANO = /\bllano\b/;
const RE_SUBIDA = /puerto|subida|subiendo|cuesta/;
const RE_CADENCIA = /cadencia|\brpm\b/;
const RE_CUESTA = /(subiendo )?(cuesta|puerto|subida)( \d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?\s*%)?/gi;
const RE_SPRINT = /all ?out|al 100 ?%/i;

function motivoSinConvertir(texto: string): MotivoSinConvertir | null {
  if (RE_TECNICA.test(texto)) return "tecnica";
  if (RE_GRUPO.test(texto)) return "grupo";
  if (RE_SIMULACION.test(texto) && RE_DESCENSO.test(texto)) return "simulacion";
  if (RE_FUERA.test(texto)) return "fuera_de_carretera";
  return null;
}

function terrenoDe(texto: string): Terreno {
  if (RE_MONTANA.test(texto)) return "montana";
  if (RE_LLANO.test(texto)) return "llano";
  return "mixto";
}

/* -------------------------------------------------------------------------- */
/* Pasos                                                                      */
/* -------------------------------------------------------------------------- */

const zonaDe = (t: Target | undefined): string | null => t?.zone?.toUpperCase().match(/Z[1-8]/)?.[0] ?? null;
const numeroDeZona = (t: Target | undefined): number | null => {
  const z = zonaDe(t);
  return z ? Number(z.slice(1)) : null;
};

function esRodaje(s: Step): boolean {
  if (s.type !== "interval" || s.duration_s == null) return false;
  if (RE_SPRINT.test(s.target?.modifier ?? "")) return false;
  const n = numeroDeZona(s.target);
  if (n == null) return s.target?.pct_low == null && s.target?.pct_high == null;
  return n <= 2;
}

function esSprint(t: Target | undefined): boolean {
  const n = numeroDeZona(t);
  return (n != null && n >= 7) || RE_SPRINT.test(t?.modifier ?? "");
}

function anadirModificador(t: Target | undefined, extra: string): Target {
  const base = t ?? {};
  if (base.modifier?.includes(extra)) return base;
  return { ...base, modifier: base.modifier ? `${base.modifier} · ${extra}` : extra };
}

function sinCuesta(texto: string, cadencia: string): string {
  const limpio = texto.replace(RE_CUESTA, "").replace(/\s{2,}/g, " ").replace(/^[\s,·]+|[\s,·]+$/g, "");
  const cad = `cadencia ${cadencia} (como en la cuesta)`;
  return limpio ? `${limpio} · ${cad}` : cad;
}

function tieneCuesta(texto: string | undefined): boolean {
  return !!texto && /cuesta|puerto|subida/i.test(texto);
}

const redondearMinuto = (s: number) => Math.max(60, Math.round(s / 60) * 60);

interface Contexto {
  reglas: ReglasDelRodillo;
  conPotencia: boolean;
  fraccion: number;
  textoTodo: string;
  /** Pasos de rodaje creados (para el techo y la variedad). */
  rodajes: Set<Step>;
  bajadas: number[];
  acortado: boolean;
  estimado: boolean;
  /** Se partió algún rodaje en bloques con cambios (§4.4). */
  variedad: boolean;
  /** Los trozos en que se partieron los rodajes: siguen siendo rodaje. */
  piezas: Set<Step>;
}

function duracionDePaso(s: Step, enSubida = false): number {
  if (s.type === "repeat") return (s.reps ?? 1) * (s.children ?? []).reduce((a, c) => a + duracionDePaso(c, enSubida), 0);
  if (s.duration_s != null) return s.duration_s;
  // En metros (solo pasa en la calle: en rodillo ya van en tiempo), con la velocidad típica.
  if (s.distance_m != null) {
    const subida = enSubida || tieneCuesta(s.target?.modifier) || tieneCuesta(s.note);
    return segundosDeMetros(s.distance_m, s.target ?? s.ramp_to, subida && s.type !== "rest");
  }
  return 0;
}

function hayBajadaSinMedida(steps: readonly Step[]): boolean {
  return steps.some((s) =>
    s.type === "repeat" ? hayBajadaSinMedida(s.children ?? []) : s.type === "rest" && s.duration_s == null && s.distance_m == null,
  );
}

/** Metros → segundos con la velocidad típica (§4.1; `lib/donde-hacerlo/sesion.ts`). */
function segundosDeMetros(metros: number, t: Target | undefined, enSubida: boolean): number {
  const kmh = enSubida ? VELOCIDAD_BICI_SUBIDA_KMH : (VELOCIDAD_BICI_KMH[zonaDe(t) ?? "Z2"] ?? VELOCIDAD_BICI_KMH.Z2!);
  return Math.max(10, Math.round((metros / 1000 / kmh) * 3600));
}

/** §3.1 y §3.2: la métrica del objetivo según haya potencia o no. */
function objetivoEnRodillo(t: Target | undefined, duracionS: number, ctx: Contexto): Target | undefined {
  if (!t) return t;
  let out: Target = { ...t };
  if (ctx.conPotencia) {
    const k = ctx.reglas.AJUSTE_POTENCIA_RODILLO;
    if (k !== 1) {
      if (out.pct_low != null) out.pct_low = Math.round(out.pct_low * k * 10) / 10;
      if (out.pct_high != null) out.pct_high = Math.round(out.pct_high * k * 10) / 10;
    }
    return out;
  }
  const n = numeroDeZona(out);
  // El % del FTP no se puede seguir sin potencia; sin zona («al 100 %») se queda para la carga.
  if (n != null) {
    delete out.pct_low;
    delete out.pct_high;
  }
  if (n != null && n <= 6 && duracionS >= ctx.reglas.PASO_MIN_PULSO_S) {
    out.metric = "hr";
  } else {
    delete out.metric;
    out = anadirModificador(out, "por sensación");
  }
  return out;
}

function convertirHoja(s: Step, ctx: Contexto): Step {
  const r = ctx.reglas;
  const out: Step = { ...s };

  // §4.1 En metros → en tiempo.
  if ((s.type === "interval" || s.type === "rest" || s.type === "ramp") && s.distance_m != null) {
    const subida = tieneCuesta(s.target?.modifier) || tieneCuesta(s.note) || RE_SUBIDA.test(ctx.textoTodo);
    out.duration_s = segundosDeMetros(s.distance_m, s.target ?? s.ramp_to, subida && s.type !== "rest");
    delete out.distance_m;
    ctx.estimado = true;
  }

  if (s.type === "interval") {
    // §2.1 Rodaje largo: se quita lo que en la calle no se pedalea.
    if (esRodaje(out) && (out.duration_s ?? 0) > r.TRAMO_LARGO_S) {
      out.duration_s = redondearMinuto(out.duration_s! * (1 - ctx.fraccion));
      ctx.acortado = true;
    }
    let t = out.target;
    // §4.1 La cuesta se hace con la cadencia.
    if (tieneCuesta(t?.modifier)) t = { ...t, modifier: sinCuesta(t!.modifier!, r.CADENCIA_DE_CUESTA) };
    if (tieneCuesta(out.note)) out.note = sinCuesta(out.note!, r.CADENCIA_DE_CUESTA);
    // §4.3 Sprint: fuera de ERG.
    if (esSprint(t)) t = anadirModificador(t, "sin ERG (modo nivel o pendiente)");
    out.target = objetivoEnRodillo(t, out.duration_s ?? 0, ctx);
    if (!out.target) delete out.target;
    if (esRodaje(s) && (s.duration_s ?? 0) > r.TRAMO_LARGO_S) ctx.rodajes.add(out);
    return out;
  }

  if (s.type === "ramp") {
    if (tieneCuesta(out.note)) out.note = sinCuesta(out.note!, r.CADENCIA_DE_CUESTA);
    const d = out.duration_s ?? 0;
    out.ramp_from = objetivoEnRodillo(out.ramp_from, d, ctx);
    out.ramp_to = objetivoEnRodillo(out.ramp_to, d, ctx);
    if (esSprint(s.ramp_to)) out.ramp_to = anadirModificador(out.ramp_to, "sin ERG (modo nivel o pendiente)");
    return out;
  }

  // rest
  if (out.target) out.target = objetivoEnRodillo(out.target, out.duration_s ?? 0, ctx);
  return out;
}

/** §4.1 La bajada (descanso sin medida) en rodillo: lo mismo que el esfuerzo de antes, entre 1′ y 5′. */
function recuperacionDeBajada(esfuerzoS: number, ctx: Contexto): Step {
  const r = ctx.reglas;
  const d = Math.min(r.RECUPERACION_DE_BAJADA_MAX_S, Math.max(r.RECUPERACION_DE_BAJADA_MIN_S, Math.round(esfuerzoS / 60) * 60 || 120));
  ctx.bajadas.push(d);
  const target = objetivoEnRodillo({ zone: "Z1", ...(ctx.conPotencia ? { metric: "power" as const } : {}) }, d, ctx);
  return { type: "rest", duration_s: d, ...(target ? { target } : {}), note: "suave, en lugar de la bajada" };
}

function esfuerzoDe(s: Step | undefined): number {
  if (!s) return 0;
  if (s.type === "repeat") return duracionDePaso(s);
  return s.type === "rest" ? 0 : (s.duration_s ?? 0);
}

function convertirLista(steps: readonly Step[], ctx: Contexto): Step[] {
  const out: Step[] = [];
  let anterior: Step | undefined;
  for (const s of steps) {
    if (s.type === "repeat") {
      const hijos = convertirLista(s.children ?? [], ctx);
      const subida = RE_SUBIDA.test(ctx.textoTodo);
      // §4.1 Subidas en bucle sin descanso: se les pone la bajada.
      if (subida && (s.reps ?? 1) > 1 && !hijos.some((h) => h.type === "rest")) {
        hijos.push(recuperacionDeBajada(hijos.reduce((a, h) => a + esfuerzoDe(h), 0), ctx));
      }
      const r: Step = { ...s, children: hijos };
      out.push(r);
      anterior = r;
      continue;
    }
    if (s.type === "rest" && s.duration_s == null && s.distance_m == null) {
      const r = recuperacionDeBajada(esfuerzoDe(anterior), ctx);
      out.push(r);
      anterior = r;
      continue;
    }
    const c = convertirHoja(s, ctx);
    out.push(c);
    if (c.type !== "rest") anterior = c;
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Techo (§2.2–2.4) y variedad (§4.4)                                         */
/* -------------------------------------------------------------------------- */

function aplicarTecho(steps: Step[], ctx: Contexto): boolean {
  const r = ctx.reglas;
  let exceso = steps.reduce((a, s) => a + duracionDePaso(s), 0) - r.TECHO_RODILLO_S;
  if (exceso <= 0) return false;
  const rodajes = [...ctx.rodajes].reverse();
  for (const s of rodajes) {
    if (exceso <= 0) break;
    const quitable = Math.max(0, (s.duration_s ?? 0) - r.RODAJE_MINIMO_S);
    const quito = Math.min(quitable, Math.ceil(exceso / 60) * 60);
    s.duration_s = (s.duration_s ?? 0) - quito;
    exceso -= quito;
  }
  if (r.SUBIR_DENTRO_DE_LA_ZONA) {
    for (const s of rodajes) {
      const z = zonaDe(s.target) ?? "Z1";
      const banda = ZONAS_POR_DEPORTE.ciclismo.find((b) => b.zone_code === z);
      if (!banda) continue;
      if (ctx.conPotencia) {
        const mitad = Math.round(((banda.pct_low + banda.pct_high) / 2) * 1000) / 10;
        const alto = Math.round(banda.pct_high * 1000) / 10;
        s.target = { ...(s.target ?? {}), zone: z, metric: "power", pct_low: mitad, pct_high: alto };
      } else {
        s.target = anadirModificador({ ...(s.target ?? {}), zone: z }, "en la parte alta de la zona");
      }
    }
  }
  return true;
}

function conVariedad(steps: Step[], ctx: Contexto): Step[] {
  const r = ctx.reglas;
  if (!r.VARIEDAD_EN_RODAJES || RE_CADENCIA.test(ctx.textoTodo)) return steps;
  return steps.flatMap((s): Step[] => {
    if (s.type === "repeat") return [{ ...s, children: conVariedad(s.children ?? [], ctx) }];
    if (!ctx.rodajes.has(s) || (s.duration_s ?? 0) < r.RODAJE_CON_VARIEDAD_DESDE_S) return [s];
    const total = s.duration_s!;
    const bloques = Math.floor(total / r.BLOQUE_DE_VARIEDAD_S);
    const resto = total - bloques * r.BLOQUE_DE_VARIEDAD_S;
    const pieza = (p: Step): Step => (ctx.piezas.add(p), p);
    const base = (d: number): Step => pieza({ type: "interval", duration_s: d, ...(s.target ? { target: s.target } : {}) });
    const cambio = (que: string): Step =>
      pieza({ type: "interval", duration_s: r.CAMBIO_DE_VARIEDAD_S, target: anadirModificador(s.target, que) });
    const sinCambio = r.BLOQUE_DE_VARIEDAD_S - r.CAMBIO_DE_VARIEDAD_S;
    const par: Step[] = [base(sinCambio), cambio(`cadencia alta ${r.CADENCIA_ALTA}`), base(sinCambio), cambio("de pie")];
    const out: Step[] = [];
    if (bloques >= 2) out.push({ type: "repeat", reps: Math.floor(bloques / 2), children: par });
    if (bloques % 2 === 1) out.push(base(sinCambio), cambio(`cadencia alta ${r.CADENCIA_ALTA}`));
    if (resto > 0) out.push(base(resto));
    ctx.variedad = true;
    return out;
  });
}

/* -------------------------------------------------------------------------- */
/* La conversión                                                              */
/* -------------------------------------------------------------------------- */

const SIN_UMBRALES = { ftpWatts: null, thresholdHr: null, maxHr: null, thresholdPaceSPerKm: null, cssSwimSPer100m: null };

function cifras(structure: WorkoutStructure, conBajadas: boolean, enSubida = false): CifrasDeLaSesion {
  return {
    duracionS: structure.steps.reduce((a, s) => a + duracionDePaso(s, enSubida), 0),
    tss: estimatePlannedTss(structure, "ciclismo", SIN_UMBRALES),
    conBajadas,
  };
}

/** §4.2 Estructura propuesta para una sesión por sensaciones sin intensidad. */
function estructuraPropuesta(totalS: number, zona: "Z1" | "Z2"): WorkoutStructure {
  const calentar = 10 * 60;
  const soltar = 5 * 60;
  const cuerpo = Math.max(10 * 60, totalS - calentar - soltar);
  return {
    version: 1,
    steps: [
      { type: "interval", duration_s: calentar, target: { zone: "Z1" } },
      { type: "interval", duration_s: cuerpo, target: { zone: zona } },
      { type: "interval", duration_s: soltar, target: { zone: "Z1" }, note: "suave" },
    ],
  };
}

function zonasDeRodaje(rodajes: Iterable<Step>): string {
  const zs = [...new Set([...rodajes].map((s) => zonaDe(s.target) ?? "Z1"))].sort();
  return zs.length > 1 ? `${zs[0]}–${zs[zs.length - 1]}` : (zs[0] ?? "Z1");
}

function hayTrabajoQueNoEsRodaje(steps: readonly Step[], rodajes: Set<Step>): boolean {
  return steps.some((s) => {
    if (s.type === "repeat") return hayTrabajoQueNoEsRodaje(s.children ?? [], rodajes);
    if (s.type !== "interval" && s.type !== "ramp") return false;
    if (rodajes.has(s)) return false;
    const n = s.type === "ramp" ? numeroDeZona(s.ramp_to) : numeroDeZona(s.target);
    return n == null ? s.type === "ramp" || esSprint(s.target) || s.target?.pct_low != null : n >= 3;
  });
}

export function biciARodillo(entrada: EntradaRodillo, reglas: ReglasDelRodillo = REGLAS_DEL_RODILLO): ResultadoRodillo {
  const pasos: string[] = [];
  textosDelArbol(entrada.structure?.steps ?? [], pasos);
  const textoTodo = normalizar(
    [entrada.textos?.titulo, entrada.textos?.descripcion, entrada.textos?.notas, ...pasos].filter(Boolean).join(" · "),
  );

  const motivo = motivoSinConvertir(textoTodo);
  if (motivo) return { convertible: false, motivo, explicacion: EXPLICACION_SIN_CONVERTIR[motivo] };

  let original = entrada.structure?.steps?.length ? entrada.structure : null;
  let propuesta = false;
  let zonaPropuesta: "Z1" | "Z2" = "Z1";
  if (!original) {
    const total = entrada.duracionPlanificadaS ?? 0;
    if (total <= 0) {
      const m: MotivoSinConvertir = textoTodo ? "sensaciones" : "vacia";
      return { convertible: false, motivo: m, explicacion: EXPLICACION_SIN_CONVERTIR[m] };
    }
    if (RE_INTENSIDAD.test(textoTodo)) {
      return { convertible: false, motivo: "sensaciones", explicacion: EXPLICACION_SIN_CONVERTIR.sensaciones };
    }
    // El texto solo se mira para la zona del rodaje: si dice Z2, Z2; si no, Z1 (el rodaje fácil de Cejuela).
    zonaPropuesta = /\bp?z2\b/.test(textoTodo) ? "Z2" : "Z1";
    original = estructuraPropuesta(total, zonaPropuesta);
    propuesta = true;
  }

  const terreno = terrenoDe(textoTodo);
  const ctx: Contexto = {
    reglas,
    conPotencia: entrada.conPotencia,
    fraccion: reglas.FRACCION_SIN_PEDALEAR[terreno],
    textoTodo,
    rodajes: new Set(),
    bajadas: [],
    acortado: false,
    estimado: false,
    variedad: false,
    piezas: new Set(),
  };

  const convertidos = convertirLista(original.steps, ctx);
  const sinTecho = cifras({ version: 1, steps: convertidos }, false);
  const techo = aplicarTecho(convertidos, ctx);
  const conCambios = conVariedad(convertidos, ctx);
  const structure: WorkoutStructure = { ...original, steps: conCambios };

  const calle = cifras(original, hayBajadaSinMedida(original.steps), RE_SUBIDA.test(textoTodo));
  if (propuesta) calle.duracionS = entrada.duracionPlanificadaS ?? calle.duracionS;
  const rodillo = cifras(structure, false);
  const trabajoPct =
    techo && sinTecho.tss && rodillo.tss ? Math.min(100, Math.round((rodillo.tss / sinTecho.tss) * 100)) : 100;

  /* El resumen (§7). */
  const antes = `${duracionAlMinuto(calle.duracionS)}${calle.conBajadas ? " + bajadas" : ""}`;
  const despues = duracionAlMinuto(rodillo.duracionS);
  const conSeries = hayTrabajoQueNoEsRodaje(structure.steps, new Set([...ctx.rodajes, ...ctx.piezas]));
  const zonas = zonasDeRodaje(ctx.rodajes);
  const bajada = ctx.bajadas.length ? duracionAlMinuto(Math.max(...ctx.bajadas)) : null;
  let linea1: string;
  if (techo) {
    const parteAlta = reglas.SUBIR_DENTRO_DE_LA_ZONA ? `, con la ${zonas} en su parte alta` : "";
    linea1 =
      trabajoPct >= 99
        ? `${antes} en calle → ${despues} en rodillo (el techo): mismo trabajo${parteAlta}.`
        : `${antes} en calle → ${despues} en rodillo (el techo): el ${trabajoPct} % del trabajo${parteAlta}.`;
  } else if (!conSeries) {
    linea1 = ctx.acortado
      ? `${antes} en calle → ${despues} en rodillo, mismo trabajo en ${zonas}.`
      : `${antes} en calle → ${despues} en rodillo, igual que en la calle.`;
  } else {
    const partes = ["las mismas series"];
    if (bajada) partes.push(`${bajada} suaves en lugar de cada bajada`);
    if (ctx.acortado) partes.push(`el rodaje con el mismo trabajo`);
    const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0];
    linea1 = `${antes} en calle → ${despues} en rodillo: ${lista}.`;
  }
  const resumen = [linea1];
  if (propuesta) resumen.push(`Va en texto: te proponemos un rodaje en ${zonaPropuesta}, con 10′ suaves al empezar y 5′ al acabar.`);
  else if (!entrada.conPotencia) resumen.push("Sin potencia: por pulso lo de 3′ o más; lo corto, por sensación.");
  else if (ctx.variedad) resumen.push("Cada 10′, 1′ con cadencia alta o de pie para que no se haga largo.");

  /* Avisos. */
  const avisos = ["Pon un ventilador de cara: sin aire, el calor te baja la potencia y te sube el pulso."];
  if (ctx.rodajes.size > 0) {
    avisos.push(
      entrada.conPotencia
        ? "Si en el rodaje el pulso se sale por arriba de la zona, baja unos vatios: es el calor."
        : "Manda el pulso: si sube sin que aprietes más, afloja para seguir en la zona.",
    );
  }
  if (entrada.conPotencia) avisos.push("Si tienes un FTP medido en rodillo, usa ese para los vatios.");
  if (JSON.stringify(structure).includes("sin ERG")) avisos.push("Los sprints, con el ERG apagado: en ERG el rodillo no te deja ir a tope.");
  if (ctx.estimado) avisos.push("Los tramos en metros se pasaron a tiempo con una velocidad típica: es una estimación.");
  if (entrada.estado === "partial" && entrada.textos?.notas) avisos.push(`Parte de la sesión va en texto: «${entrada.textos.notas}».`);
  if (rodillo.duracionS > reglas.TECHO_RODILLO_S) avisos.push("Aun así pasa del techo del rodillo: habla con tu entrenador si se te hace larga.");

  return { convertible: true, structure, propuesta, terreno, calle, rodillo, trabajoPct, techo, resumen, avisos };
}

/* -------------------------------------------------------------------------- */
/* Encadenados (§6)                                                           */
/* -------------------------------------------------------------------------- */

export interface TramoParaRodillo {
  deporte: "natacion" | "ciclismo" | "carrera";
  entrada: EntradaRodillo;
}

export interface TramoEnRodillo {
  deporte: TramoParaRodillo["deporte"];
  /** `null`: el tramo no es de bici y no se toca. */
  rodillo: ResultadoRodillo | null;
}

/** Un encadenado: solo la bici pasa a rodillo; la carrera, igual. */
export function encadenadoEnRodillo(tramos: readonly TramoParaRodillo[], reglas: ReglasDelRodillo = REGLAS_DEL_RODILLO): TramoEnRodillo[] {
  return tramos.map((t, i) => {
    if (t.deporte !== "ciclismo") return { deporte: t.deporte, rodillo: null };
    const r = biciARodillo(t.entrada, reglas);
    if (r.convertible && tramos[i + 1]?.deporte === "carrera") {
      r.avisos.push("Deja las zapatillas junto al rodillo: la transición, igual de corta.");
    }
    return { deporte: t.deporte, rodillo: r };
  });
}
