// ESPEJO de entrenos-online/lib/zones.ts — adaptado: aquí sobra formatPowerValue y faltan zoneNumber, isHighIntensityZone y zonasParaPrompt, que este repo no usa; `ZONAS_POR_DEPORTE` e `ifDeLaZona` van literales (los usa el TSS planificado, `lib/actividades/metrics.ts`; las zonas que ve el atleta siguen saliendo de `zone_definitions`); las funciones y tipos comunes son literales (ThresholdSource incluido: lo usa la cascada, `lib/athlete/zones-cascade.ts`). Un arreglo aquí debe llevarse allí (y al revés).
/* =============================================================================
 * ESPEJO de `entrenos-online/lib/zones.ts` (repo del ENTRENADOR).
 * NO SE TOCA SIN SINCRONIZAR EL OTRO. Los dos ficheros van juntos o no van.
 *
 * De este punto hacia abajo el contenido es una COPIA LITERAL del fichero del
 * entrenador, incluidos sus comentarios. No se adapta, no se refactoriza, no
 * se "mejora": si algo hay que cambiar, se cambia ALLÍ y se copia aquí.
 *
 * ¿Por qué copia y no extracción a un paquete? Porque la app del atleta es un
 * LECTOR PURO: no define lógica de dominio propia (doctrina de
 * `docs/specs/app-atleta/plan-convergencia.md`, repo del entrenador). Este
 * módulo es puro, pequeño y sin dependencias de servidor — precisamente el
 * caso que el entrenador escribió para reutilizarse. Con dos repos git
 * independientes, la copia + un test de paridad es más barata y más honesta
 * que un monorepo prematuro (decisión ya tomada en ese plan).
 *
 * EL GUARDARRAÍL: `lib/zones.test.ts` fija VALORES NUMÉRICOS CONCRETOS
 * calculados con la fórmula del entrenador. Si cualquiera de las dos copias
 * deriva, ese test grita. No lo relajes para que pase: sincroniza.
 *
 * Dependencia: `@/lib/format` (`formatPace`, `formatCyclingPower`), que en
 * este repo es a su vez un espejo parcial del `lib/format.ts` del entrenador.
 * ========================================================================== */

/**
 * Cálculo puro de zonas: traduce el umbral de un atleta + las definiciones de
 * zona estándar (% del umbral) a rangos de ritmo/potencia reales.
 *
 * Sin imports de servidor — reutilizable en cliente y servidor.
 *
 * Modelo:
 *   - Las `zone_definitions` guardan el rango como fracción de la VELOCIDAD
 *     umbral (natación/carrera) o del FTP en W/kg (ciclismo).
 *   - Natación/carrera trabajan en PACE (segundos por unidad de distancia).
 *     Como velocidad = distancia / tiempo, a más velocidad → menos tiempo:
 *       pace_zona = pace_umbral / pct_velocidad
 *     Por tanto el pct_high (más rápido) da MENOS segundos y el pct_low
 *     (más lento) da MÁS segundos. La dirección se invierte respecto al %.
 *   - Ciclismo trabaja en VATIOS por defecto (decisión del entrenador, 21-oct):
 *     zona_W = pct * FTP_W (sin invertir). El peso NO es requisito. Los W/kg
 *     (zona_wkg = pct * ftp_wkg) son la moneda de reserva —cuando solo hay un
 *     ancla de nivel en W/kg y no hay vatios— y el dato secundario si hay peso.
 */

import { formatCyclingPower, formatNumber, formatPace, formatPaceValue } from "@/lib/format";

export type DisciplineKind = "natacion" | "ciclismo" | "carrera";

/**
 * De dónde sale el rango de una zona concreta:
 *   - "level": derivado del nivel del atleta (level_thresholds).
 *   - "athlete_threshold": derivado del umbral manual del atleta.
 *   - "override": valor manual editado para esa zona concreta.
 */
export type ZoneSource = "level" | "athlete_threshold" | "override";

/** Origen del umbral efectivo de una disciplina (cascada de precedencia). */
export type ThresholdSource = "athlete" | "level" | "none";

/** Mapa de discipline_id (DB) → kind. natacion=1, ciclismo=2, carrera=3. */
export const DISCIPLINE_KIND_BY_ID: Record<number, DisciplineKind> = {
  1: "natacion",
  2: "ciclismo",
  3: "carrera",
};

/* ========================================================================== */
/* Las 8 zonas de Cejuela por deporte — espejo de `zone_definitions`           */
/* ========================================================================== */

/** Una fila de `zone_definitions` (los % son fracción del umbral). */
export interface ZonaDefinida {
  zone_code: string;
  label: string;
  pct_low: number;
  pct_high: number;
  order_index: number;
}

/**
 * Nombre de cada zona, IGUAL en los tres deportes (decisión del entrenador,
 * 21-oct-2026). Z2, Z4 y Z6 son los HITOS de Cejuela: Z2 ES el umbral aeróbico
 * (VT1), Z4 ES el umbral anaeróbico (VT2), Z6 ES el VO2max (VAM en carrera, PAM
 * en bici, A3 en natación). Z1 no es «recuperación»: en Cejuela es el grueso
 * del volumen fácil, por debajo de VT1 — el rodaje fácil es Z1.
 * Fuente: Cejuela-Anta & Esteve-Lanao 2011, Tabla 2.
 */
const NOMBRE_DE_LA_ZONA: Readonly<Record<string, string>> = {
  Z1: "Aeróbico extensivo",
  Z2: "Umbral aeróbico",
  Z3: "Entre umbrales",
  Z4: "Umbral anaeróbico",
  Z5: "Supraumbral",
  Z6: "VO2max",
  Z7: "Capacidad láctica",
  Z8: "Potencia láctica",
};

function zonas(
  bordes: readonly (readonly [number, number])[],
): ReadonlyArray<ZonaDefinida> {
  return bordes.map(([pct_low, pct_high], i) => {
    const zone_code = `Z${i + 1}`;
    return {
      zone_code,
      label: NOMBRE_DE_LA_ZONA[zone_code]!,
      pct_low,
      pct_high,
      order_index: i + 1,
    };
  });
}

/**
 * LAS ZONAS DE LA APP, por deporte. Carrera y natación en fracción de la
 * VELOCIDAD de umbral; bici en fracción de la POTENCIA de umbral (FTP). Sin
 * huecos ni solapes: el `pct_high` de cada zona es el `pct_low` de la
 * siguiente.
 *
 * DÓNDE VIVE EL CONCEPTO. La tabla de verdad es `zone_definitions` (la leen la
 * cascada de zonas, la biblioteca, el MCP, el export a TrainingPeaks). Esto es
 * su ESPEJO EN CÓDIGO, y existe por una sola razón: hay quien pinta el % sin
 * ir a la base —el texto de «Copiar a TrainingPeaks» en el navegador, el .zwo
 * y el texto que se publica en intervals.icu (`DEFAULT_ZONE_DEFINITIONS`,
 * `lib/export/trainingpeaks.ts`, que se construye de AQUÍ)— y el IF de cada
 * zona para el TSS planificado (`ifDeLaZona`, abajo). La app del atleta lleva
 * este bloque literal en su `lib/zones.ts` (ESPEJO). Los dos sitios
 * los ata `lib/zones.migracion.test.ts`: lee la migración que siembra la tabla
 * y falla si un solo borde o nombre no coincide con esto. Cambiar una zona es
 * una migración nueva + este bloque, en el mismo paso.
 *
 * FUENTE (brief `docs/investigacion/zonas-cejuela.md`, decisión del entrenador
 * del 21-oct-2026; migración `20261021120000_zonas_cejuela_por_deporte.sql`):
 *   · Z4 = 0,98-1,02 en los tres: cifra del entrenador.
 *   · Carrera y bici: Z2 y Z6 rodean la mediana MEDIDA de VT1 y de
 *     VO2max/PAM en los atletas de su grupo (Cejuela & Sellés-Pérez 2022;
 *     Sellés-Pérez et al. 2024; tesis de Sellés-Pérez 2017).
 *   · Natación: su tabla publicada (tesis de Sellés-Pérez 2017, Tabla 21)
 *     pasada de % de TIEMPO a % de VELOCIDAD; el umbral es la CSS (decisión
 *     del entrenador, no el T800).
 */
export const ZONAS_POR_DEPORTE: Readonly<
  Record<DisciplineKind, ReadonlyArray<ZonaDefinida>>
> = {
  carrera: zonas([
    [0.6, 0.86],
    [0.86, 0.9],
    [0.9, 0.98],
    [0.98, 1.02],
    [1.02, 1.11],
    [1.11, 1.16],
    [1.16, 1.3],
    [1.3, 1.6],
  ]),
  ciclismo: zonas([
    [0.6, 0.73],
    [0.73, 0.78],
    [0.78, 0.98],
    [0.98, 1.02],
    [1.02, 1.23],
    [1.23, 1.29],
    [1.29, 1.5],
    [1.5, 2.0],
  ]),
  natacion: zonas([
    [0.6, 0.82],
    [0.82, 0.85],
    [0.85, 0.98],
    [0.98, 1.02],
    [1.02, 1.22],
    [1.22, 1.28],
    [1.28, 1.38],
    [1.38, 1.6],
  ]),
};

/**
 * IF (intensity factor) representativo de una zona: el CENTRO de su banda en
 * `ZONAS_POR_DEPORTE` (Z4 = 1,00 en los tres deportes). Es LA ÚNICA tabla de IF
 * por zona: la usan el TSS planificado desde el reparto de zonas
 * (`computeZoneWeightedTss`, lib/periodization/target-tss.ts), el peso de cada
 * sesión en el reparto del TSS semanal (`zoneIfForSessionWeight`) y el TSS
 * planificado de una estructura (`estimatePlannedTss`, lib/actividades/metrics.ts).
 * El exponente (IF² o IF³ en natación) NO va aquí: es `exponenteDelIf`
 * (lib/planning/doctrina-carga.ts).
 *
 * Decisión del entrenador, 21-oct-2026. Sustituye a dos tablas a mano que no
 * salían de las zonas y se contradecían (Z4 = 0,88 en una y 0,92 en la otra; Z1
 * = 0,55 en las dos).
 *
 * Sin deporte (una mezcla de varios, o un deporte sin zonas como el gimnasio):
 * la media de los centros de los tres. Un rango (`"Z3-Z4"`) se lee por su zona
 * más alta, como `zoneNumber`. `null` si el código no es Z1..Z8.
 */
export function ifDeLaZona(
  zone: string | null | undefined,
  discipline?: string | null,
): number | null {
  if (!zone) return null;
  const nums = zone.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  const n = Math.max(...nums.map(Number));
  if (!(n >= 1 && n <= 8)) return null;
  const centro = (kind: DisciplineKind) => {
    const z = ZONAS_POR_DEPORTE[kind][n - 1]!;
    return (z.pct_low + z.pct_high) / 2;
  };
  if (discipline === "carrera" || discipline === "ciclismo" || discipline === "natacion") {
    return centro(discipline);
  }
  return (centro("carrera") + centro("ciclismo") + centro("natacion")) / 3;
}

export interface ZoneRange {
  zoneCode: string; // "Z4"
  label: string;
  // Para pace: low/high en segundos (low = más lento = nº mayor; high = más
  // rápido = nº menor). Para W/kg: low/high en W/kg (low < high).
  low: number;
  high: number;
  /**
   * Moneda de `low`/`high` en ciclismo: `"W"` = vatios absolutos (la de por
   * defecto); ausente o `"W/kg"` = W/kg. Natación y carrera no la llevan.
   */
  unit?: "W" | "W/kg";
  /**
   * De dónde sale este rango concreto. Opcional para no romper consumidores
   * que solo leen low/high (p.ej. TP-export). Cuando lo rellena la cascada de
   * `getAthleteZones`, indica el nivel de precedencia que ganó esta zona.
   */
  source?: ZoneSource;
}

interface ZoneDefinitionInput {
  zone_code: string;
  label: string | null;
  pct_low: number;
  pct_high: number;
  order_index: number;
}

/**
 * Natación/carrera: convierte umbral (seg) + % de velocidad → rango de pace (seg).
 *
 * pace = pace_umbral / pct_velocidad. El pct_high (más rápido) produce el pace
 * MÁS RÁPIDO (menos segundos) y el pct_low produce el MÁS LENTO (más segundos).
 *
 * @returns slowest (más segundos, pct_low) y fastest (menos segundos, pct_high).
 */
export function computePaceZone(
  thresholdSeconds: number,
  pctLow: number,
  pctHigh: number,
): { slowest: number; fastest: number } {
  return {
    slowest: thresholdSeconds / pctLow,
    fastest: thresholdSeconds / pctHigh,
  };
}

/**
 * Ciclismo: zona en W/kg = pct * FTP (W/kg). Directo, sin inversión.
 *
 * @returns low (pct_low * ftp) y high (pct_high * ftp), con low <= high.
 */
export function computePowerZone(
  ftpWkg: number,
  pctLow: number,
  pctHigh: number,
): { low: number; high: number } {
  return {
    low: ftpWkg * pctLow,
    high: ftpWkg * pctHigh,
  };
}

/**
 * Dado el umbral del atleta + las zone_definitions de su disciplina, devuelve
 * los 8 ZoneRange ordenados por `order_index`.
 *
 * Si falta el umbral correspondiente a la disciplina, devuelve [].
 */
export function computeAthleteZones(input: {
  discipline: DisciplineKind;
  thresholdPaceSeconds?: number | null;
  thresholdCyclingDecimal?: number | null;
  /** Ciclismo: FTP en VATIOS. Si llega, manda sobre `thresholdCyclingDecimal`. */
  thresholdCyclingWatts?: number | null;
  definitions: ReadonlyArray<ZoneDefinitionInput>;
}): ZoneRange[] {
  const {
    discipline,
    thresholdPaceSeconds,
    thresholdCyclingDecimal,
    thresholdCyclingWatts,
  } = input;

  const defs = [...input.definitions].sort(
    (a, b) => a.order_index - b.order_index,
  );

  if (discipline === "ciclismo") {
    if (thresholdCyclingWatts != null && thresholdCyclingWatts > 0) {
      return defs.map((d) => {
        const { low, high } = computePowerZone(
          thresholdCyclingWatts,
          d.pct_low,
          d.pct_high,
        );
        return {
          zoneCode: d.zone_code,
          label: d.label ?? d.zone_code,
          low,
          high,
          unit: "W" as const,
        };
      });
    }
    if (thresholdCyclingDecimal == null || thresholdCyclingDecimal <= 0) {
      return [];
    }
    return defs.map((d) => {
      const { low, high } = computePowerZone(
        thresholdCyclingDecimal,
        d.pct_low,
        d.pct_high,
      );
      return {
        zoneCode: d.zone_code,
        label: d.label ?? d.zone_code,
        low,
        high,
      };
    });
  }

  // natacion | carrera → pace
  if (thresholdPaceSeconds == null || thresholdPaceSeconds <= 0) {
    return [];
  }
  return defs.map((d) => {
    const { slowest, fastest } = computePaceZone(
      thresholdPaceSeconds,
      d.pct_low,
      d.pct_high,
    );
    // Para pace: low = extremo más lento (más segundos), high = más rápido.
    return {
      zoneCode: d.zone_code,
      label: d.label ?? d.zone_code,
      low: slowest,
      high: fastest,
    };
  });
}

/**
 * Formato legible de un ZoneRange reusando lib/format.
 *   natación → "1:25–1:32 /100m"
 *   carrera  → "4:05–4:18 /km"
 *   ciclismo → "152–210 W" (`unit: "W"`) o "3,80–4,10 W/kg"
 *
 * Para pace mostramos del más rápido al más lento (high→low en segundos),
 * que es el orden natural de lectura "X a Y".
 *
 * Los W/kg salen de `formatNumber` — la MISMA fuente que `formatCyclingPower`
 * en `lib/format.ts`. Antes esta función se formateaba los suyos por su cuenta
 * con `.toFixed(2)`, así que la ficha del atleta podía enseñar el rango de la
 * zona en inglés (`3.80–4.10`) y la potencia de esa misma zona en castellano
 * dos líneas más abajo.
 *
 * Un extremo que no sea un número positivo devuelve `"—"` ENTERO, no un rango
 * de guiones: cuando el atleta no tiene umbral, `computePaceZone` propaga 0 y
 * esto imprimía `"—–—"` — tres rayas seguidas que no se leen como "no hay
 * dato" sino como texto roto.
 */
export function formatZoneRange(
  range: ZoneRange,
  discipline: DisciplineKind,
): string {
  const missing = (v: number) => !Number.isFinite(v) || v <= 0;
  if (missing(range.low) || missing(range.high)) return "—";

  if (discipline === "ciclismo") {
    if (range.unit === "W") {
      return `${Math.round(range.low)}–${Math.round(range.high)} W`;
    }
    return `${formatNumber(range.low, 2)}–${formatNumber(range.high, 2)} W/kg`;
  }

  const unit = discipline === "natacion" ? "100m" : "km";
  // El extremo rápido va SIN unidad para no repetirla; el lento la lleva.
  // `formatPaceValue` da ese número desnudo — antes se obtenía partiendo la
  // salida de `formatPace` por el espacio, una ida y vuelta que se rompía en
  // silencio si cambiaba el separador.
  const fastest = formatPaceValue(range.high); // "4:05"
  const slowest = formatPace(range.low, unit); // "4:18 /km"
  return `${fastest}–${slowest}`; // "4:05–4:18 /km"
}

/**
 * Helper de formato directo de potencia (re-export semántico).
 * Útil cuando solo se quiere un valor puntual de W/kg.
 */
export function formatPowerValue(v: number | null | undefined): string {
  return formatCyclingPower(v);
}
