import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { computeAthleteZones, type ZoneRange } from "@/lib/zones";
import type { PhysiologyThresholds } from "@/lib/strava/metrics";
import {
  resolveAthleteZones,
  type AthleteDisciplineZones as ZonasDeLaCascada,
  type LevelRow,
  type LevelThresholdRow,
  type OverrideRow,
  type ThresholdRow,
  type ZoneDefRow,
} from "@/lib/athlete/zones-cascade";
import {
  deriveCyclingWatts,
  type UmbralesEnPantalla,
} from "@/lib/athlete/threshold-proposal";

type SC = SupabaseClient<Database>;

/**
 * Las zonas Z1–Z8 del atleta, resueltas con LA MISMA cascada que ve su
 * entrenador: `resolveAthleteZones` (`lib/athlete/zones-cascade.ts`, copia
 * literal de `entrenos-online/lib/athletes/zones-cascade.ts`).
 *
 * ---------------------------------------------------------------------------
 * POR QUÉ YA NO SE LEE `athlete_physiology` (2026-10-11)
 *
 * Hasta hoy esta app resolvía las zonas desde `athlete_physiology`, la fila que
 * el propio atleta escribía en /zonas, porque la policy de `athlete_thresholds`
 * solo dejaba leer al entrenador. Resultado medido en el atleta real f9c8…: el
 * entrenador le prescribía la bici a 5,20 W/kg (≈377 W, su nivel N8) y la
 * carrera a 3:20/km, y él veía 193 W y 3:40/km. Dos apps, dos tablas de zonas
 * para el mismo atleta.
 *
 * Ahora la fuente es la del entrenador: `athlete_thresholds` → nivel
 * (`athlete_discipline_levels` + `level_thresholds`) → retoques
 * (`athlete_zone_overrides`). La migración
 * `entrenos-online/supabase/migrations/20261011110000_umbral_fuente_unica.sql`
 * le da al atleta lectura de su umbral y sus niveles. El atleta ya no escribe
 * su umbral: lo PROPONE (`app/(app)/zonas/actions.ts`).
 *
 * ---------------------------------------------------------------------------
 * LO ÚNICO PROPIO DE ESTA APP: LOS VATIOS
 *
 * El entrenador planifica la bici en W/kg; el ciclo-computador del atleta marca
 * vatios. `thresholdWatts` es el FTP con el que se calcula su TSS
 * (`athlete_physiology.ftp_watts`, espejo del umbral del entrenador, que puede
 * llevar unos vatios tecleados a mano) cuando el umbral es SUYO; cuando sale
 * del nivel no hay FTP propio y se traduce el W/kg del nivel con su peso.
 * `wattZones` son los mismos % sobre esos vatios. Los retoques del entrenador
 * van en W/kg y solo se aplican a `zones`: pasarlos a vatios sería inventar
 * un número que él no tecleó.
 * ---------------------------------------------------------------------------
 */

export interface AthleteDisciplineZones extends ZonasDeLaCascada {
  /** Ciclismo: FTP en vatios absolutos. `null` en nado/carrera o sin dato. */
  thresholdWatts: number | null;
  /** Ciclismo: los 8 rangos en vatios. `[]` en nado/carrera o sin FTP. */
  wattZones: ZoneRange[];
}

/** Lo que la cascada no sabe y hace falta para los vatios. */
export interface VatiosDelAtleta {
  /** `athlete_physiology.ftp_watts` — el FTP del TSS (espejo del entrenador). */
  ftpWattsEspejo: number | null;
  /** `athletes.body_weight_kg`. */
  bodyWeightKg: number | null;
}

/**
 * Núcleo PURO: a la salida de la cascada le añade los vatios de la bici.
 * Separado de la consulta para poder fijarlo con tests.
 */
export function conVatios(
  cascada: ReadonlyArray<ZonasDeLaCascada>,
  definitions: ReadonlyArray<ZoneDefRow>,
  vatios: VatiosDelAtleta,
): AthleteDisciplineZones[] {
  return cascada.map((d) => {
    if (d.disciplineKind !== "ciclismo") {
      return { ...d, thresholdWatts: null, wattZones: [] };
    }
    const espejo =
      vatios.ftpWattsEspejo != null && vatios.ftpWattsEspejo > 0
        ? vatios.ftpWattsEspejo
        : null;
    const watts =
      d.thresholdSource === "athlete" && espejo != null
        ? espejo
        : deriveCyclingWatts(d.thresholdCyclingDecimal, vatios.bodyWeightKg);
    const wattZones =
      watts != null
        ? computeAthleteZones({
            discipline: "ciclismo",
            thresholdCyclingDecimal: watts,
            definitions: definitions.filter(
              (def) => def.discipline_id === d.disciplineId,
            ),
          })
        : [];
    return { ...d, thresholdWatts: watts, wattZones };
  });
}

/**
 * El umbral vigente en la moneda de /zonas (segundos y vatios): lo que el
 * atleta ve y con lo que se compara lo que escribe antes de proponerlo.
 */
export function umbralesEnPantalla(
  zonas: ReadonlyArray<AthleteDisciplineZones>,
): UmbralesEnPantalla {
  const de = (kind: AthleteDisciplineZones["disciplineKind"]) =>
    zonas.find((z) => z.disciplineKind === kind);
  return {
    cssSwimSPer100m: de("natacion")?.thresholdPaceSeconds ?? null,
    thresholdPaceSPerKm: de("carrera")?.thresholdPaceSeconds ?? null,
    ftpWatts: de("ciclismo")?.thresholdWatts ?? null,
  };
}

/**
 * Los umbrales VIGENTES del atleta en la forma de `PhysiologyThresholds`: FTP,
 * ritmo y CSS de la cascada (los de su entrenador, los de sus zonas) y la FC
 * de su `athlete_physiology` (que es suya). Es lo que deben usar las pantallas
 * que CLASIFICAN por zonas o comparan con «su FTP» (detección de intervalos,
 * curva de potencia, resumen del perfil), para que digan lo mismo que /zonas.
 *
 * El TSS NO pasa por aquí: lo calcula `getAthleteThresholds` sobre
 * physiology, que es el espejo del umbral del entrenador para el TSS.
 *
 * `null` si alguna lectura falla.
 */
export async function getUmbralesVigentes(
  supabase: SC,
  athleteId: string,
  bodyWeightKg: number | null,
): Promise<PhysiologyThresholds | null> {
  const { data: fc, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (error) {
    console.error("[zones-queries.getUmbralesVigentes] athlete_physiology", error);
    return null;
  }
  const zonas = await getAthleteZones(supabase, athleteId, {
    ftpWattsEspejo: fc?.ftp_watts ?? null,
    bodyWeightKg,
  });
  if (!zonas) return null;
  const v = umbralesEnPantalla(zonas);
  return {
    ftpWatts: v.ftpWatts,
    thresholdHr: fc?.threshold_hr ?? null,
    maxHr: fc?.max_hr ?? null,
    thresholdPaceSPerKm: v.thresholdPaceSPerKm,
    cssSwimSPer100m: v.cssSwimSPer100m,
  };
}

/**
 * Lee las cinco entradas de la cascada con la sesión del atleta (RLS: solo
 * lo suyo, y los catálogos) y devuelve sus zonas por disciplina.
 *
 * `null` = alguna lectura FALLÓ. No es lo mismo que «no tiene umbral» (eso
 * vuelve como disciplinas con `zones: []`): una tabla de zonas a medias, o
 * vacía por un timeout, se leería como «no tienes zonas».
 */
export async function getAthleteZones(
  supabase: SC,
  athleteId: string,
  vatios: VatiosDelAtleta,
): Promise<AthleteDisciplineZones[] | null> {
  const [thresholds, levels, levelThresholds, defs, overrides] =
    await Promise.all([
      supabase
        .from("athlete_thresholds")
        .select(
          "discipline_id, threshold_pace_seconds, threshold_cycling_decimal, updated_at",
        )
        .eq("athlete_id", athleteId),
      supabase
        .from("athlete_discipline_levels")
        .select("discipline_id, level_id")
        .eq("athlete_id", athleteId),
      supabase
        .from("level_thresholds")
        .select("discipline_id, level_id, z4_pace_seconds, z4_cycling_decimal"),
      supabase
        .from("zone_definitions")
        .select("discipline_id, zone_code, label, pct_low, pct_high, order_index")
        .order("order_index", { ascending: true }),
      supabase
        .from("athlete_zone_overrides")
        .select("discipline_id, zone_code, low_value, high_value")
        .eq("athlete_id", athleteId),
    ]);

  const lecturas = {
    athlete_thresholds: thresholds.error,
    athlete_discipline_levels: levels.error,
    level_thresholds: levelThresholds.error,
    zone_definitions: defs.error,
    athlete_zone_overrides: overrides.error,
  };
  for (const [tabla, error] of Object.entries(lecturas)) {
    if (error) {
      console.error(`[zones-queries.getAthleteZones] ${tabla}`, error);
      return null;
    }
  }

  const definitions = (defs.data ?? []) as ZoneDefRow[];
  const cascada = resolveAthleteZones({
    thresholds: (thresholds.data ?? []) as ThresholdRow[],
    levels: (levels.data ?? []) as LevelRow[],
    levelThresholds: (levelThresholds.data ?? []) as LevelThresholdRow[],
    definitions,
    overrides: (overrides.data ?? []) as OverrideRow[],
  });
  return conVatios(cascada, definitions, vatios);
}
