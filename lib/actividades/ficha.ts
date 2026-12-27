/**
 * LA FICHA de una actividad hecha (`app/(app)/actividades/[id]`, dirección
 * A · Ficha del 23-dic-2026): las cuentas que la pantalla necesita y que no
 * son de pintar. Todo puro, para probarlo sin navegador.
 *
 *  · `reducirSeries`: las series del reloj van a 1 s (una salida de 5 h son
 *    18.000 puntos por serie). A la pantalla le bastan ~360: un punto por
 *    píxel de la gráfica. Se reducen EN EL SERVIDOR, así que al móvil llega
 *    mucho menos de lo que llegaba.
 *  · `cifrasDeLaFicha`: las seis cifras de cabecera, solo las que tienen dato.
 *  · `filasDelPlan`: «Lo que tocaba», plan contra hecho.
 *  · `vueltaDeLaFicha`: a dónde vuelve el botón de atrás y cómo se llama.
 */
import { duracionAlMinuto, duracionDelPaso } from "@/lib/duracion";
import { formatPaceValue } from "@/lib/format";
import { VUELTA_A_CALENDARIO, vueltaDesde, type Desde } from "@/lib/avisos/destinos";
import type { DisciplineCode } from "@/lib/design/tokens";

import {
  SIN_DATO,
  formatDistance,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatTimePrecise,
  intensityLabel,
} from "./format";
import type { StreamsCompactos } from "./streams";

/* ───────────────────────────────────────────────────────────── Las series */

type Serie = (number | null)[];

export interface SeriesDeLaFicha {
  /** Segundos desde la salida de cada punto. */
  t: number[];
  potencia: Serie | null;
  pulso: Serie | null;
  altitud: Serie | null;
  /** Velocidad, en m/s (la gráfica la enseña como ritmo o km/h). */
  velocidad: Serie | null;
  /** Posición de cada punto, para el marcador del mapa. */
  lat: Serie | null;
  lng: Serie | null;
}

/** Un punto por píxel de una gráfica de móvil: más no se ve. */
export const PUNTOS_DE_LA_FICHA = 360;

const esNumero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** La media de `serie[desde, hasta)` sin contar los huecos; `null` si todo son huecos. */
function media(serie: readonly (number | null)[], desde: number, hasta: number): number | null {
  let suma = 0;
  let n = 0;
  for (let i = desde; i < hasta; i++) {
    const v = serie[i];
    if (esNumero(v)) {
      suma += v;
      n += 1;
    }
  }
  return n > 0 ? suma / n : null;
}

function reducir(serie: readonly (number | null)[] | undefined, total: number, puntos: number, decimales: number): Serie | null {
  if (!serie || serie.length !== total) return null;
  const out: Serie = [];
  let conDato = 0;
  const f = 10 ** decimales;
  for (let i = 0; i < puntos; i++) {
    const desde = Math.floor((i * total) / puntos);
    const hasta = Math.max(desde + 1, Math.floor(((i + 1) * total) / puntos));
    const m = media(serie, desde, hasta);
    if (m != null) conDato += 1;
    out.push(m == null ? null : Math.round(m * f) / f);
  }
  // Una serie con uno o ningún punto no es una gráfica.
  return conDato >= 2 ? out : null;
}

/**
 * Las series de la actividad a `maximo` puntos como mucho (media de cada
 * tramo, sin contar huecos). `null` si no hay nada que dibujar.
 */
export function reducirSeries(streams: StreamsCompactos | null | undefined, maximo = PUNTOS_DE_LA_FICHA): SeriesDeLaFicha | null {
  const tiempos = streams?.sampled_at_s;
  if (!streams || !tiempos || tiempos.length < 2) return null;
  const total = tiempos.length;
  const puntos = Math.max(2, Math.min(maximo, total));
  const t: number[] = [];
  for (let i = 0; i < puntos; i++) t.push(tiempos[Math.floor((i * total) / puntos)]);
  const series: SeriesDeLaFicha = {
    t,
    potencia: reducir(streams.watts, total, puntos, 0),
    pulso: reducir(streams.heartrate, total, puntos, 0),
    altitud: reducir(streams.altitude, total, puntos, 1),
    velocidad: reducir(streams.velocity_smooth, total, puntos, 2),
    lat: reducir(streams.lat, total, puntos, 6),
    lng: reducir(streams.lng, total, puntos, 6),
  };
  if (!series.lat || !series.lng) {
    series.lat = null;
    series.lng = null;
  }
  const hayAlgo = series.potencia || series.pulso || series.altitud || series.velocidad;
  return hayAlgo ? series : null;
}

/** Las series de quien no se ha movido del sitio: sin velocidad, altitud ni posición. `null` si no queda nada que dibujar. */
export function seriesSinDesplazarse(series: SeriesDeLaFicha | null): SeriesDeLaFicha | null {
  if (!series?.pulso && !series?.potencia) return null;
  return { ...series, velocidad: null, altitud: null, lat: null, lng: null };
}

/* ────────────────────────────────────────────────────── Cifras de cabecera */

export interface CifraDeFicha {
  etiqueta: string;
  /** El número: «38,6», «1:16:40», «4:35». */
  valor: string;
  /** Su unidad, en pequeño: «km», «W», «/km». Vacía si no lleva. */
  unidad: string;
}

/** «38,6 km» → «38,6» + «km»; «4:35/km» → «4:35» + «/km»; «1:16:40» → sin unidad. */
export function partirCifra(texto: string): { valor: string; unidad: string } {
  const m = /^([\d.,:\u00a0\u202f]+)(.*)$/.exec(texto.trim());
  if (!m) return { valor: texto.trim(), unidad: "" };
  return { valor: m[1].trim(), unidad: m[2].trim() };
}

export interface ActividadParaCifras {
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  has_heartrate: boolean;
  average_watts: number | null;
  weighted_average_watts: number | null;
  tss: number | null;
  if_factor: number | null;
  calories: number | null;
}

export interface ConfigParaCifras {
  discipline: DisciplineCode | null;
  showElevation: boolean;
  showPower: boolean;
  showSwimLengths: boolean;
}

const cifra = (etiqueta: string, texto: string): CifraDeFicha | null =>
  texto === SIN_DATO ? null : { etiqueta, ...partirCifra(texto) };

/** «0,83»: el factor de intensidad con dos decimales y coma. */
export function formatIF(v: number | null | undefined): string {
  if (!esNumero(v) || v <= 0) return SIN_DATO;
  return v.toFixed(2).replace(".", ",");
}

/**
 * Las cifras de cabecera, en orden de la maqueta: distancia, tiempo,
 * desnivel (o largos), potencia normalizada (o ritmo), pulso y TSS; en el
 * rodillo, sin desnivel, entra la potencia media. Solo las
 * que tienen dato, y siempre FILAS COMPLETAS de tres: seis si hay seis, tres
 * si no llega (una rejilla con un hueco al final parece un fallo).
 */
export function cifrasDeLaFicha(
  { distance_m, average_speed_ms, total_elevation_gain, ...resto }: ActividadParaCifras,
  cfg: ConfigParaCifras,
  largos: number | null = null,
  /** `false` en el gimnasio: ni distancia, ni velocidad, ni desnivel (`seDesplaza`). */
  desplazandose = true,
): CifraDeFicha[] {
  const a: ActividadParaCifras = desplazandose
    ? { ...resto, distance_m, average_speed_ms, total_elevation_gain }
    : { ...resto, distance_m: null, average_speed_ms: null, total_elevation_gain: null };
  const conPotencia = cfg.showPower && a.average_watts != null;
  const candidatas: (CifraDeFicha | null)[] = [
    cifra("Distancia", formatDistance(a.distance_m, cfg.discipline)),
    cifra("Tiempo", formatTimePrecise(a.moving_time_s)),
    cfg.showSwimLengths
      ? largos != null && largos > 0
        ? { etiqueta: "Largos", valor: String(largos), unidad: "" }
        : null
      : cfg.showElevation && esNumero(a.total_elevation_gain) && a.total_elevation_gain > 0
        ? cifra("Desnivel", formatElevation(a.total_elevation_gain))
        : null, // «0 m» no es un dato: es el rodillo, o un archivo sin altitud.
    conPotencia
      ? a.weighted_average_watts != null
        ? cifra("Pot. norm.", formatPower(a.weighted_average_watts))
        : cifra("Potencia", formatPower(a.average_watts))
      : cifra(intensityLabel(cfg.discipline), formatIntensity(a.average_speed_ms, cfg.discipline)),
    a.has_heartrate ? cifra("Pulso", formatHR(a.average_heartrate).replace("bpm", "ppm")) : null,
    esNumero(a.tss) && a.tss > 0
      ? { etiqueta: "TSS", valor: String(Math.round(a.tss)), unidad: formatIF(a.if_factor) === SIN_DATO ? "" : `IF ${formatIF(a.if_factor)}` }
      : null,
    // De reserva, para completar la fila si falta alguna de las de arriba.
    conPotencia && a.weighted_average_watts != null ? cifra("Pot. media", formatPower(a.average_watts)) : null,
    conPotencia ? cifra(intensityLabel(cfg.discipline), formatIntensity(a.average_speed_ms, cfg.discipline)) : null,
    esNumero(a.calories) && a.calories > 0 ? { etiqueta: "Calorías", valor: String(Math.round(a.calories)), unidad: "kcal" } : null,
  ];
  const con = candidatas.filter((c): c is CifraDeFicha => c != null).slice(0, 6);
  if (con.length >= 6) return con;
  if (con.length >= 3) return con.slice(0, 3);
  return con;
}

/* ───────────────────────────────────────────────────────── Lo que tocaba */

/**
 * Lo que la ficha escribe donde falta una cifra. Con palabras, no con una
 * raya: se lee igual en voz alta y no se confunde con un signo menos.
 */
export const SIN_DATO_EN_LA_FICHA = "sin dato";

export type EstadoDelPlan = "bien" | "aviso" | "sin-comparar";

export interface FilaDelPlan {
  concepto: string;
  plan: string;
  hecho: string;
  estado: EstadoDelPlan;
}

/** Dentro del ±10 % de lo planificado se da por cumplido. */
export function estadoContraElPlan(hecho: number | null | undefined, plan: number | null | undefined): EstadoDelPlan {
  if (!esNumero(hecho) || !esNumero(plan) || plan <= 0 || hecho <= 0) return "sin-comparar";
  const pct = hecho / plan;
  return pct >= 0.9 && pct <= 1.1 ? "bien" : "aviso";
}

/**
 * Las filas de «Lo que tocaba»: duración, distancia y TSS, plan contra hecho.
 * Una fila solo sale si el PLAN la tiene: sin dato del plan no hay con qué
 * comparar.
 */
export function filasDelPlan(
  plan: { duration_s: number | null; distance_m: number | null; tss: number | null },
  hecho: { moving_time_s: number | null; distance_m: number | null; tss: number | null },
  disciplina: DisciplineCode | null,
): FilaDelPlan[] {
  const filas: FilaDelPlan[] = [];
  if (esNumero(plan.duration_s) && plan.duration_s > 0) {
    filas.push({
      concepto: "Duración",
      plan: formatTimePrecise(plan.duration_s),
      hecho: esNumero(hecho.moving_time_s) && hecho.moving_time_s > 0 ? formatTimePrecise(hecho.moving_time_s) : SIN_DATO_EN_LA_FICHA,
      estado: estadoContraElPlan(hecho.moving_time_s, plan.duration_s),
    });
  }
  if (esNumero(plan.distance_m) && plan.distance_m > 0) {
    filas.push({
      concepto: "Distancia",
      plan: formatDistance(plan.distance_m, disciplina),
      hecho: esNumero(hecho.distance_m) && hecho.distance_m > 0 ? formatDistance(hecho.distance_m, disciplina) : SIN_DATO_EN_LA_FICHA,
      estado: estadoContraElPlan(hecho.distance_m, plan.distance_m),
    });
  }
  if (esNumero(plan.tss) && plan.tss > 0) {
    filas.push({
      concepto: "TSS",
      plan: String(Math.round(plan.tss)),
      hecho: esNumero(hecho.tss) && hecho.tss > 0 ? String(Math.round(hecho.tss)) : SIN_DATO_EN_LA_FICHA,
      estado: estadoContraElPlan(hecho.tss, plan.tss),
    });
  }
  return filas;
}

/* ──────────────────────────────────────────────────────── Las repeticiones */

export interface Repeticion {
  n: number;
  /** Vatios, ppm o segundos de ritmo (por km; nadando, por 100 m), según `base`. */
  valor: number;
  duracion_s: number;
  /** ¿Dentro de la banda del plan? `null` si el plan no da banda. */
  enBanda: boolean | null;
}

export interface RepeticionesDeLaFicha {
  /** Cuántas series pedía el plan (las de su banda más alta); `null` sin banda. */
  delPlan: number | null;
  /** La zona de esa banda («Z5»), si todas las series piden la misma. */
  zona: string | null;
  base: "power" | "pace" | "hr";
  repeticiones: Repeticion[];
  /** La banda del plan (mismo valor que las repeticiones), si la da. */
  banda: { min: number; max: number } | null;
  /** Nadando, el ritmo va por 100 m. */
  nadando?: boolean;
}

/** Un tramo del plan, como lo da `buildOverlay`: su zona y, rara vez, sus límites ya en cifras. */
export interface TramoDelPlan {
  kind: "interval" | "rest" | "ramp";
  zone?: string | null;
  targetMin: number | null;
  targetMax: number | null;
  /** Su sitio en el tiempo, ya estirado a lo que duró la actividad. */
  startS?: number;
  endS?: number;
}

type Reconocida = { duration_s: number; mean_watts: number | null; mean_hr: number | null; mean_pace_s_per_km: number | null; basis: "power" | "pace" | "hr" };

const medianaDe = (v: readonly number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;

/**
 * Las series que pedía el plan: cuántas y cuánto dura cada una (`null` si no
 * lo dice). Son los tramos de Z4 para arriba o, si no los hay, los de la zona
 * más alta; dos seguidos sin nada en medio son uno. `"mezcla"` si pide a la vez
 * dos intensidades fuertes. `null` sin pasos que contar.
 */
function seriesDelPlan(plan: readonly TramoDelPlan[], base: Reconocida["basis"]): { n: number; dura: number | null } | "mezcla" | null {
  const conZona = plan.some((p) => p.kind === "interval" && /Z[1-8]/i.test(p.zone ?? ""));
  const nivel = (p: TramoDelPlan): number | null => {
    if (p.kind !== "interval") return null;
    if (conZona) return Number(/Z([1-8])/i.exec(p.zone ?? "")?.[1] ?? NaN) || null;
    return esNumero(p.targetMax) ? (base === "pace" ? -p.targetMax : p.targetMax) : null;
  };
  const niveles = plan.map(nivel);
  const vistos = niveles.filter((x): x is number => x != null);
  if (vistos.length === 0) return null;
  const tope = Math.max(...vistos);
  if (conZona && vistos.some((x) => x >= 4 && x !== tope)) return "mezcla";
  let n = 0;
  const duran: number[] = [];
  plan.forEach((p, i) => {
    if (niveles[i] !== tope) return;
    const dura = esNumero(p.startS) && esNumero(p.endS) ? p.endS - p.startS : null;
    if (i > 0 && niveles[i - 1] === tope) {
      if (dura != null && duran.length > 0) duran[duran.length - 1] += dura;
      return;
    }
    n += 1;
    if (dura != null) duran.push(dura);
  });
  return { n, dura: duran.length > 0 ? medianaDe(duran) : null };
}

/**
 * ¿Son estas las series de la sesión? Lo que el reloj deja ver no siempre lo
 * es: una salida con cuestas también tiene esfuerzos y recuperaciones. Ante la
 * duda no se enseñan, y «Lo que tocaba» se queda en el plan contra el total.
 *
 *  · Con pasos en el plan: tienen que ser más o menos las que pedía (de la
 *    mitad a una de más por cada cinco) y durar más o menos lo mismo.
 *  · Sin ellos (un plan de solo texto): tienen que ser claramente iguales.
 */
function sonLasSeries(hechas: readonly Reconocida[], valores: readonly number[], pedidas: ReturnType<typeof seriesDelPlan>): boolean {
  if (pedidas === "mezcla") return false;
  const n = hechas.length;
  const dura = medianaDe(hechas.map((x) => x.duration_s));
  if (pedidas) {
    if (pedidas.n < 2 || n < pedidas.n / 2 || n > pedidas.n + Math.floor(pedidas.n / 5)) return false;
    return pedidas.dura == null || (dura >= pedidas.dura * 0.6 && dura <= pedidas.dura * 1.5);
  }
  const valor = medianaDe(valores);
  const parecidas = (v: readonly number[], centro: number, margen: number) => v.filter((x) => Math.abs(x - centro) <= centro * margen).length >= v.length * 0.75;
  return parecidas(hechas.map((x) => x.duration_s), dura, 0.25) && parecidas(valores, valor, 0.12);
}

/**
 * Las series reconocidas (`detectIntervals`) contra la banda que pedía el
 * plan (`buildOverlay`). `null` con menos de dos o si no son las de la sesión.
 *
 * El árbol de pasos guarda la ZONA («Z5»), no los vatios. Con potencia, la
 * banda sale de las zonas del propio atleta (`vatiosDeLaZona`: la misma cuenta
 * que lleva el entreno al reloj). Con pulso o con ritmo no se traduce: la app
 * no tiene tabla de zonas de pulso, y el ritmo no se pinta en banda.
 */
export function repeticionesDeLaFicha(
  intervalos: readonly Reconocida[],
  plan: readonly TramoDelPlan[],
  vatiosDeLaZona?: (zona: string) => { min: number; max: number } | null,
  nadando = false,
): RepeticionesDeLaFicha | null {
  if (intervalos.length < 2) return null;
  const base = intervalos[0].basis;
  const valorDe = (i: Reconocida) => (base === "power" ? i.mean_watts : base === "hr" ? i.mean_hr : i.mean_pace_s_per_km);
  const pedidas = seriesDelPlan(plan, base);
  if (!sonLasSeries(intervalos, intervalos.map((i) => valorDe(i) ?? 0), pedidas)) return null;
  // Los límites de cada serie del plan: los que traiga o, con potencia, los de su zona.
  const conLimites = plan.map((p) => {
    if (p.kind !== "interval" || (esNumero(p.targetMin) && esNumero(p.targetMax))) return p;
    const z = base === "power" && p.zone && vatiosDeLaZona ? vatiosDeLaZona(p.zone) : null;
    return z ? { ...p, targetMin: z.min, targetMax: z.max } : p;
  });
  // La banda: la de las series del plan, si todas piden lo mismo.
  const series = conLimites.filter((p) => p.kind === "interval" && esNumero(p.targetMin) && esNumero(p.targetMax));
  const fuertes = series.filter((p) => (p.targetMax as number) === Math.max(...series.map((x) => x.targetMax as number)));
  const banda =
    base !== "pace" && fuertes.length > 0
      ? { min: Math.min(...fuertes.map((p) => p.targetMin as number)), max: Math.max(...fuertes.map((p) => p.targetMax as number)) }
      : null;
  const zonas = new Set(fuertes.map((p) => p.zone?.toUpperCase().match(/Z[1-8]/)?.[0] ?? null));
  const zona = zonas.size === 1 ? [...zonas][0] : null;
  const repeticiones: Repeticion[] = [];
  // El objetivo del plan puede venir en otra unidad que la de las repeticiones
  // (pulso en el plan, vatios en el reloj): una banda que no se parece a lo
  // medido no se pinta.
  const medidos = intervalos.map(valorDe).filter((v): v is number => esNumero(v) && v > 0);
  const mediana = medidos.length ? medianaDe(medidos) : null;
  const bandaCreible = banda != null && mediana != null && mediana >= banda.min * 0.5 && mediana <= banda.max * 2 ? banda : null;
  for (const i of intervalos) {
    const v = valorDe(i);
    if (!esNumero(v) || v <= 0) continue;
    repeticiones.push({
      n: repeticiones.length + 1,
      valor: Math.round(v),
      duracion_s: i.duration_s,
      enBanda: bandaCreible ? v >= bandaCreible.min * 0.98 && v <= bandaCreible.max * 1.02 : null,
    });
  }
  return repeticiones.length >= 2
    ? { delPlan: bandaCreible && pedidas && pedidas !== "mezcla" ? pedidas.n : null, zona: bandaCreible ? zona : null, base, repeticiones, banda: bandaCreible, nadando }
    : null;
}

const UNIDAD_DE_BASE = { power: "W", hr: "ppm", pace: "s/km" } as const;

/** Lo medido en una repetición, escrito: «217 W», «162 ppm», «4:42 /km» o, nadando, «1:35 /100 m» (un ritmo nunca en segundos sueltos). */
export function textoDeRepeticion({ base, nadando }: Pick<RepeticionesDeLaFicha, "base" | "nadando">, valor: number): string {
  return base === "pace" ? `${formatPaceValue(valor)}\u00a0${nadando ? "/100\u00a0m" : "/km"}` : `${valor}\u00a0${UNIDAD_DE_BASE[base]}`;
}

/** La media de las repeticiones, redondeada. */
export function mediaDeLasRepeticiones(r: RepeticionesDeLaFicha): number {
  return Math.round(r.repeticiones.reduce((a, x) => a + x.valor, 0) / r.repeticiones.length);
}

/**
 * Las filas que las series añaden a «Lo que tocaba»: cuántas, a cuánto y
 * cuántas dentro de la banda. Solo con banda del plan: sin ella no hay con
 * qué comparar y las series se enseñan solas, en su tira.
 */
export function filasDeLasRepeticiones(r: RepeticionesDeLaFicha | null): FilaDelPlan[] {
  if (!r?.banda) return [];
  const u = UNIDAD_DE_BASE[r.base];
  const n = r.repeticiones.length;
  const pedidas = r.delPlan && r.delPlan > 0 ? r.delPlan : n;
  const media = mediaDeLasRepeticiones(r);
  const dentro = r.repeticiones.filter((x) => x.enBanda).length;
  return [
    { concepto: "Series", plan: String(pedidas), hecho: String(n), estado: n === pedidas ? "bien" : "aviso" },
    {
      concepto: "En las series",
      plan: `${r.banda.min}-${r.banda.max} ${u}`,
      hecho: `${media} ${u}`,
      estado: media >= r.banda.min * 0.98 && media <= r.banda.max * 1.02 ? "bien" : "aviso",
    },
    { concepto: "En la banda", plan: `${pedidas} de ${pedidas}`, hecho: `${dentro} de ${n}`, estado: dentro === n ? "bien" : "aviso" },
  ];
}

/** «La 9 y la 10, por debajo», «Todas en la banda», «4 fuera de la banda». Vacío sin banda. */
export function resumenDeLaBanda(r: RepeticionesDeLaFicha | null): string {
  if (!r?.banda) return "";
  const banda = r.banda;
  const fuera = r.repeticiones.filter((x) => x.enBanda === false);
  if (fuera.length === 0) return "Todas en la banda";
  const debajo = fuera.every((x) => x.valor < banda.min);
  const encima = fuera.every((x) => x.valor > banda.max);
  if (fuera.length > 3 || (!debajo && !encima)) return `${fuera.length} fuera de la banda`;
  const cuales = fuera.map((x) => `la ${x.n}`);
  const lista = cuales.length === 1 ? cuales[0] : `${cuales.slice(0, -1).join(", ")} y ${cuales[cuales.length - 1]}`;
  return `${lista.charAt(0).toUpperCase()}${lista.slice(1)}, por ${debajo ? "debajo" : "encima"}`;
}

/* ─────────────────────────────────────────────────── El cursor y las zonas */

/**
 * Dónde arranca el cursor de las gráficas: en el momento más fuerte (el
 * máximo de potencia; sin potencia, el de pulso). Así la lectura de arriba
 * dice algo desde el principio y el punto del mapa ya está en su sitio. Sin
 * ninguna de las dos, a mitad de la actividad.
 */
export function indiceInicialDelCursor(series: SeriesDeLaFicha | null, conPotencia: boolean): number | null {
  if (!series || series.t.length === 0) return null;
  const serie = (conPotencia ? series.potencia : null) ?? series.pulso;
  let mejor = -1;
  let tope = -Infinity;
  if (serie) {
    for (let i = 0; i < serie.length; i++) {
      const v = serie[i];
      if (v != null && v > tope) {
        tope = v;
        mejor = i;
      }
    }
  }
  return mejor >= 0 ? mejor : Math.floor((series.t.length - 1) / 2);
}

/** El tiempo en una zona: «45 s», «24 min», «1:27 h». */
export function tiempoEnZona(seg: number): string {
  if (!esNumero(seg) || seg <= 0) return "0 min";
  // Por debajo del minuto, los segundos: en una zona también cuentan.
  return seg < 60 ? duracionDelPaso(seg) : duracionAlMinuto(seg);
}

/** La hora sin el cero de delante: «7:10», como la dice el reloj del móvil. */
export function horaCorta(hhmm: string): string {
  return hhmm.replace(/^0(\d)/, "$1");
}

/**
 * La hora del reloj del atleta (en su zona, estuviera donde estuviera) a la que
 * corresponde un instante UTC, sin saber su zona: la actividad trae su salida
 * en las dos (`start_date`, el instante; `start_date_local`, su reloj escrito
 * como UTC) y la diferencia es el desfase. `null` si falta alguna. Es una
 * cuenta sobre texto en UTC: sale igual en el servidor y en el navegador.
 */
export function horaDelReloj(instanteUtc: string, a: { start_date: string | null; start_date_local: string; sin_hora: boolean }): string | null {
  if (a.sin_hora || !a.start_date) return null;
  const enUtc = (iso: string) => Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
  const CUARTO = 900_000;
  const desfase = Math.round((enUtc(a.start_date_local) - enUtc(a.start_date)) / CUARTO) * CUARTO;
  const instante = enUtc(instanteUtc);
  if (Number.isNaN(desfase) || Number.isNaN(instante) || Math.abs(desfase) > 14 * 3_600_000) return null;
  return horaCorta(new Date(instante + desfase).toISOString().slice(11, 16));
}

/* ───────────────────────────────────────────────────────────── El origen */

export interface OrigenDeLaFicha {
  href: string;
  etiqueta: string;
}

const ORIGENES: { prefijo: string; etiqueta: string }[] = [
  { prefijo: "/calendario", etiqueta: "Calendario" },
  { prefijo: "/grupo", etiqueta: "Grupo" },
  { prefijo: "/hoy", etiqueta: "Hoy" },
  { prefijo: "/analitica", etiqueta: "Analítica" },
  { prefijo: "/rutas", etiqueta: "Rutas" },
  { prefijo: "/actividades", etiqueta: "Actividades" },
];

const POR_DEFECTO: OrigenDeLaFicha = { href: "/actividades", etiqueta: "Actividades" };

/**
 * De dónde vino el atleta: el botón de atrás lleva su nombre («Calendario»)
 * y vuelve allí. Sale de la cabecera `Referer` de la navegación; solo se
 * aceptan rutas de la propia app (misma máquina, prefijo conocido), y la
 * propia ficha no cuenta como origen.
 */
export function origenDeLaFicha(referer: string | null | undefined, host: string | null | undefined): OrigenDeLaFicha {
  if (!referer) return POR_DEFECTO;
  let ruta: string;
  let consulta: string;
  try {
    const url = new URL(referer);
    if (host && url.host !== host) return POR_DEFECTO;
    ruta = url.pathname;
    // Con su consulta: la vuelta cae en la misma semana o el mismo filtro.
    consulta = url.search;
  } catch {
    return POR_DEFECTO;
  }
  if (/^\/actividades\/[^/]+/.test(ruta)) return POR_DEFECTO;
  const o = ORIGENES.find((x) => ruta === x.prefijo || ruta.startsWith(`${x.prefijo}/`));
  if (!o) return POR_DEFECTO;
  return { href: `${ruta}${consulta}`, etiqueta: o.etiqueta };
}

/**
 * La vuelta de la ficha: manda el `?desde=` de la dirección (`vueltaDesde`, el
 * mapa único); sin él, la pantalla de la que se vino (`origenDeLaFicha`). Si
 * los dos dicen lo mismo gana la dirección exacta de la que se vino, con su
 * sesión o su filtro. Si no se sabe cuál era (una recarga, un enlace
 * guardado), «Calendario» lleva al día de la actividad.
 */
export function vueltaDeLaFicha({
  desde,
  referer,
  host,
  dia,
}: {
  desde: Desde;
  referer: string | null | undefined;
  host: string | null | undefined;
  dia: string;
}): OrigenDeLaFicha {
  const deLaCabecera = origenDeLaFicha(referer, host);
  const conocida = vueltaDesde(desde);
  if (!conocida || conocida.texto === deLaCabecera.etiqueta) return deLaCabecera;
  return { href: conocida === VUELTA_A_CALENDARIO ? `/calendario/dia/${dia}` : conocida.href, etiqueta: conocida.texto };
}

/* ─────────────────────────────────────────────────────────────── El RPE */

const PALABRA_DEL_RPE = [
  "Sin esfuerzo",
  "Muy muy suave",
  "Muy suave",
  "Suave",
  "Moderado",
  "Algo duro",
  "Duro",
  "Muy duro",
  "Muy muy duro",
  "Casi máximo",
  "Máximo esfuerzo",
];

/** «Duro, 7 de 10». Las palabras son las de la hoja «Cómo fue el entreno». */
export function fraseDelRpe(rpe: number): string {
  const n = Math.max(0, Math.min(10, Math.round(rpe)));
  // La escala de la hoja pone «Duro» en el 6; se respeta tal cual.
  return `${PALABRA_DEL_RPE[n]}, ${n} de 10`;
}

/* ─────────────────────────────────────────────────────── Sin recorrido */

/**
 * Por qué esta actividad no tiene mapa, dicho llano (en vez de una caja
 * vacía). El orden importa: lo más concreto primero.
 */
export function motivoSinRecorrido(a: { origen: string | null; sin_hora: boolean; enInterior: boolean; disciplina: DisciplineCode | null }): string {
  if (a.sin_hora) return "TrainingPeaks solo envía el resumen de esta sesión: no hay mapa ni gráficas.";
  if (a.disciplina === "natacion") return "En la piscina no hay GPS, así que no hay mapa.";
  if (a.enInterior) return "En el rodillo o en la cinta no hay GPS, así que no hay mapa.";
  if (a.origen === "NEXO_FIT") return "El archivo que subiste no trajo el recorrido. Si tu reloj lo grabó, vuelve a subir el .FIT original y lo añadimos.";
  return "El reloj no guardó el recorrido de esta salida.";
}

/* ───────────────────────────────────────────────────────────── Aplausos */

/** «Lucía e Íñigo»: la «y» pasa a «e» delante de «i» o «hi» (no de «hie» ni de «y»). */
function unir(a: string, b: string): string {
  const e = /^h?[ií]/i.test(b.trim()) && !/^hie/i.test(b.trim());
  return `${a} ${e ? "e" : "y"} ${b}`;
}

/**
 * «Lucía, Íñigo y 5 más han aplaudido». `nombres` son los que se conocen (los
 * primeros) y `total`, cuántos han aplaudido. Sin nombres, solo el número.
 */
export function fraseDeAplausos(nombres: readonly string[], total: number): { quienes: string; resto: string } | null {
  const n = Math.max(0, Math.round(total));
  if (n <= 0) return null;
  const con = nombres.map((x) => x.trim()).filter(Boolean).slice(0, 2);
  if (con.length === 0) return { quienes: "", resto: n === 1 ? "1 persona del grupo ha aplaudido" : `${n} personas del grupo han aplaudido` };
  const mas = n - con.length;
  if (mas <= 0) return { quienes: con.length === 2 ? unir(con[0], con[1]) : con[0], resto: con.length === 1 ? "ha aplaudido" : "han aplaudido" };
  return { quienes: con.join(", "), resto: `y ${mas} más han aplaudido` };
}
