// ESPEJO de entrenos-online/lib/zones.ts — adaptado: aquí sobra formatPowerValue y faltan zoneNumber e isHighIntensityZone, que este repo no usa; las funciones y tipos comunes son literales (ThresholdSource incluido: lo usa la cascada, `lib/athlete/zones-cascade.ts`). Un arreglo aquí debe llevarse allí (y al revés).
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
