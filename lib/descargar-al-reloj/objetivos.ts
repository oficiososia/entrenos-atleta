/**
 * objetivos.ts — El objetivo de UN paso del entreno en la moneda del reloj:
 * ritmo (m/s), potencia (W) o pulso (lpm), con LAS ZONAS DEL ATLETA. PURO.
 *
 * El árbol de pasos (`lib/workouts/structure.ts`) dice «Z4», a veces «Z4 de
 * potencia» (`metric`) y rara vez un % del umbral (`pct_low/high`, en tanto por
 * ciento: 95 = 95 %). Un reloj no sabe qué es la Z4 de Tritones —sus zonas son
 * otras—, así que el fichero lleva el RANGO ABSOLUTO que esa zona es para este
 * atleta, el mismo que ve en «Ver la sesión» (`rangosDeZonaPorDeporte`):
 *
 *  · carrera y natación → ritmo: sus zonas en s/km o s/100 m, pasadas a m/s;
 *  · bici → potencia: sus zonas en vatios (la cascada ya las da en W);
 *  · pulso → solo cuando el paso lo pide (`metric: "hr"`) con un % y hay pulso
 *    de umbral. Tritones no tiene tabla de zonas de pulso: una «Z3 de pulso»
 *    sin % no se traduce a lpm inventando una.
 *
 * Lo que no se puede traducir sin inventar (sin umbral, zona que no existe)
 * sale ABIERTO: el paso existe con su duración y su nombre lleva la zona, así
 * que el atleta la ve en el reloj aunque este no le avise si se sale.
 */
import type { Target } from "@/lib/workouts/structure";
import type { DisciplineKind, ZoneRange } from "@/lib/zones";

export type Objetivo =
  /** Ritmo como velocidad: `lentoMs` < `rapidoMs` (m/s). */
  | { tipo: "ritmo"; lentoMs: number; rapidoMs: number }
  | { tipo: "potencia"; bajoW: number; altoW: number }
  | { tipo: "pulso"; bajoLpm: number; altoLpm: number }
  | { tipo: "abierto" };

/** Lo que hace falta del atleta para traducir zonas a cifras. */
export interface UmbralesDelReloj {
  /** Sus zonas YA resueltas por la cascada: ritmo en s (por km o por 100 m), bici en W. */
  zonas: Partial<Record<DisciplineKind, readonly ZoneRange[]>>;
  ftpWatts: number | null;
  /** Carrera: s/km. */
  ritmoUmbralSPorKm: number | null;
  /** Natación: s/100 m. */
  cssSPor100m: number | null;
  /** Pulso de umbral (lpm). */
  fcUmbral: number | null;
}

export const SIN_UMBRALES: UmbralesDelReloj = {
  zonas: {},
  ftpWatts: null,
  ritmoUmbralSPorKm: null,
  cssSPor100m: null,
  fcUmbral: null,
};

const ABIERTO: Objetivo = { tipo: "abierto" };

/** 95 → 0,95; 0,95 → 0,95 (los dos se han visto). */
function fraccion(n: number): number {
  return n > 3 ? n / 100 : n;
}

function pctDe(t: Target): { bajo: number; alto: number } | null {
  const lo = t.pct_low ?? t.pct_high;
  const hi = t.pct_high ?? t.pct_low;
  if (lo == null || hi == null || !(lo > 0) || !(hi > 0)) return null;
  const [a, b] = [fraccion(lo), fraccion(hi)].sort((x, y) => x - y);
  return { bajo: a!, alto: b! };
}

/** Metros que mide el umbral de ritmo de la disciplina (1 km o 100 m). */
function metrosDelRitmo(d: DisciplineKind): number {
  return d === "natacion" ? 100 : 1000;
}

function umbralDeRitmo(d: DisciplineKind, u: UmbralesDelReloj): number | null {
  const v = d === "natacion" ? u.cssSPor100m : d === "carrera" ? u.ritmoUmbralSPorKm : null;
  return v != null && v > 0 ? v : null;
}

function zonaDelAtleta(zone: string | undefined, d: DisciplineKind, u: UmbralesDelReloj): ZoneRange | null {
  const codigo = zone?.toUpperCase().match(/Z[1-8]/)?.[0];
  if (!codigo) return null;
  const z = u.zonas[d]?.find((r) => r.zoneCode.toUpperCase() === codigo);
  if (!z || !(z.low > 0) || !(z.high > 0)) return null;
  return z;
}

/** El objetivo de un `Target` para esta disciplina y este atleta. */
export function objetivoDe(t: Target | undefined, d: DisciplineKind, u: UmbralesDelReloj): Objetivo {
  if (!t) return ABIERTO;
  const metrica = t.metric ?? (d === "ciclismo" ? "power" : "pace");
  const pct = pctDe(t);

  if (metrica === "hr") {
    if (pct && u.fcUmbral && u.fcUmbral > 0) {
      return { tipo: "pulso", bajoLpm: Math.round(pct.bajo * u.fcUmbral), altoLpm: Math.round(pct.alto * u.fcUmbral) };
    }
    // Sin %: la zona va en el nombre (no hay zonas de pulso, ver la cabecera).
    // Tampoco se cambia por su zona de potencia o de ritmo: sería otra cosa.
    return ABIERTO;
  }

  if (d === "ciclismo") {
    if (pct && u.ftpWatts && u.ftpWatts > 0) {
      return { tipo: "potencia", bajoW: Math.round(pct.bajo * u.ftpWatts), altoW: Math.round(pct.alto * u.ftpWatts) };
    }
    const z = zonaDelAtleta(t.zone, d, u);
    if (z && z.unit === "W") return { tipo: "potencia", bajoW: Math.round(z.low), altoW: Math.round(z.high) };
    return ABIERTO;
  }

  // carrera | natación → ritmo.
  const metros = metrosDelRitmo(d);
  const umbral = umbralDeRitmo(d, u);
  if (pct && umbral) {
    // ritmo = umbral / pct  →  velocidad = pct · metros / umbral.
    return { tipo: "ritmo", lentoMs: (pct.bajo * metros) / umbral, rapidoMs: (pct.alto * metros) / umbral };
  }
  const z = zonaDelAtleta(t.zone, d, u);
  if (z) {
    // En ritmo `low` es el extremo LENTO (más segundos) y `high` el rápido.
    return { tipo: "ritmo", lentoMs: metros / z.low, rapidoMs: metros / z.high };
  }
  return ABIERTO;
}

/** Une dos objetivos (una rampa: del inicio al final). Si no casan, el final. */
export function unirObjetivos(a: Objetivo, b: Objetivo): Objetivo {
  if (a.tipo === "ritmo" && b.tipo === "ritmo") {
    return { tipo: "ritmo", lentoMs: Math.min(a.lentoMs, b.lentoMs), rapidoMs: Math.max(a.rapidoMs, b.rapidoMs) };
  }
  if (a.tipo === "potencia" && b.tipo === "potencia") {
    return { tipo: "potencia", bajoW: Math.min(a.bajoW, b.bajoW), altoW: Math.max(a.altoW, b.altoW) };
  }
  if (a.tipo === "pulso" && b.tipo === "pulso") {
    return { tipo: "pulso", bajoLpm: Math.min(a.bajoLpm, b.bajoLpm), altoLpm: Math.max(a.altoLpm, b.altoLpm) };
  }
  return b.tipo !== "abierto" ? b : a;
}
