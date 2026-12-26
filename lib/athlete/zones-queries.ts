import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { formatZoneRange } from "@/lib/zones";
import type { PhysiologyThresholds } from "@/lib/actividades/metrics";
import {
  resolveAthleteZones,
  type AthleteDisciplineZones as ZonasDeLaCascada,
  type LevelRow,
  type LevelThresholdRow,
  type OverrideRow,
  type ThresholdRow,
  type ZoneDefRow,
} from "@/lib/athlete/zones-cascade";
import type { UmbralesEnPantalla } from "@/lib/athlete/threshold-proposal";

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
 * LA BICI VA EN VATIOS (21-oct): la cascada (`resolveAthleteZones`) recibe el
 * FTP en W (`athlete_physiology.ftp_watts`) y el peso, y devuelve las zonas de
 * bici en vatios (`zones`, `unit: "W"`) con los W/kg como dato secundario
 * (`wkgZones`, solo con peso). Ya no hay una capa de vatios propia de esta app:
 * un concepto, un sitio. Los retoques del entrenador van en W/kg y la cascada
 * los pasa a vatios con el peso.
 * ---------------------------------------------------------------------------
 */

export type AthleteDisciplineZones = ZonasDeLaCascada;

/** Lo que la tabla de zonas guardadas no trae y la cascada necesita para los vatios. */
export interface VatiosDelAtleta {
  /** `athlete_physiology.ftp_watts` — el FTP del TSS (espejo del entrenador). */
  ftpWattsEspejo: number | null;
  /** `athletes.body_weight_kg`. */
  bodyWeightKg: number | null;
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
    ftpWatts: de("ciclismo")?.thresholdCyclingWatts ?? null,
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
  // A la vez: su FTP entra en la cuenta de las zonas, no en qué filas se leen.
  const [{ data: fc, error }, entradas] = await Promise.all([
    supabase
      .from("athlete_physiology")
      .select("ftp_watts, threshold_hr, max_hr")
      .eq("athlete_id", athleteId)
      .maybeSingle(),
    leerEntradasDeLasZonas(supabase, athleteId),
  ]);
  if (error) {
    console.error("[zones-queries.getUmbralesVigentes] athlete_physiology", error);
    return null;
  }
  if (!entradas) return null;
  const zonas = zonasDeLasEntradas(entradas, { ftpWattsEspejo: fc?.ftp_watts ?? null, bodyWeightKg });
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
  const entradas = await leerEntradasDeLasZonas(supabase, athleteId);
  return entradas ? zonasDeLasEntradas(entradas, vatios) : null;
}

/** Las cinco entradas de la cascada, tal como salen de la base. */
export interface EntradasDeLasZonas {
  thresholds: ThresholdRow[];
  levels: LevelRow[];
  levelThresholds: LevelThresholdRow[];
  definitions: ZoneDefRow[];
  overrides: OverrideRow[];
}

/** La cuenta, sin leer: las cinco entradas y los vatios → las zonas por disciplina. */
export function zonasDeLasEntradas(e: EntradasDeLasZonas, vatios: VatiosDelAtleta): AthleteDisciplineZones[] {
  return resolveAthleteZones({ ...e, ftpWatts: vatios.ftpWattsEspejo, bodyWeightKg: vatios.bodyWeightKg });
}

/**
 * Las cinco lecturas, a la vez. No necesitan el FTP ni el peso: quien también
 * lee `athlete_physiology` la pide junto a estas, no antes (26-dic-2026).
 * `null` = alguna falló (ver `getAthleteZones`).
 */
export async function leerEntradasDeLasZonas(supabase: SC, athleteId: string): Promise<EntradasDeLasZonas | null> {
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

  return {
    thresholds: (thresholds.data ?? []) as ThresholdRow[],
    levels: (levels.data ?? []) as LevelRow[],
    levelThresholds: (levelThresholds.data ?? []) as LevelThresholdRow[],
    definitions: (defs.data ?? []) as ZoneDefRow[],
    overrides: (overrides.data ?? []) as OverrideRow[],
  };
}

/**
 * Cuándo fijó el entrenador el umbral de cada disciplina
 * (`athlete_thresholds.umbral_fijado_at`), por `discipline_id`; solo las que
 * tienen fecha. Ver `lib/athlete/umbral-fijado-el.ts`.
 *
 * La columna llega con una migración que aún NO está aplicada: hasta entonces
 * la lectura falla (columna desconocida) y esto devuelve `{}` sin ruido, y
 * Zonas se ve como siempre. Por lo mismo va con el cliente SIN tipos: los
 * tipos generados (`lib/database.types.ts`) no la conocen todavía.
 */
export async function leerUmbralesFijadosEl(
  supabase: SC,
  athleteId: string,
): Promise<Record<number, string>> {
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .from("athlete_thresholds")
    .select("discipline_id, umbral_fijado_at")
    .eq("athlete_id", athleteId);
  if (error) {
    // 42703: la columna aún no existe (migración sin aplicar). Lo esperado.
    if (error.code !== "42703") console.error("[zones-queries.leerUmbralesFijadosEl]", error);
    return {};
  }
  const out: Record<number, string> = {};
  for (const r of (data ?? []) as { discipline_id: number; umbral_fijado_at: string | null }[]) {
    if (r.umbral_fijado_at) out[r.discipline_id] = r.umbral_fijado_at;
  }
  return out;
}

/**
 * Cada zona de cada deporte en SU ritmo o vatios («Z2» → «4:30–4:50 /km»), para
 * que «Ver la sesión» no diga solo «Z2» (QA 8-nov, N-06). Vacío por deporte si
 * no hay umbral; `{}` si no se pudo leer (la sesión se ve igual, sin rangos).
 */
export async function rangosDeZonaPorDeporte(
  supabase: SC,
  athleteId: string,
  bodyWeightKg: number | null,
): Promise<Partial<Record<"natacion" | "ciclismo" | "carrera", Record<string, string>>>> {
  const [{ data: fc }, entradas] = await Promise.all([
    supabase.from("athlete_physiology").select("ftp_watts").eq("athlete_id", athleteId).maybeSingle(),
    leerEntradasDeLasZonas(supabase, athleteId),
  ]);
  const zonas = entradas ? zonasDeLasEntradas(entradas, { ftpWattsEspejo: fc?.ftp_watts ?? null, bodyWeightKg }) : null;
  const out: Partial<Record<"natacion" | "ciclismo" | "carrera", Record<string, string>>> = {};
  for (const z of zonas ?? []) {
    const kind = z.disciplineKind;
    if (kind !== "natacion" && kind !== "ciclismo" && kind !== "carrera") continue;
    const mapa: Record<string, string> = {};
    for (const r of z.zones) {
      const t = formatZoneRange(r, kind);
      if (t !== "—") mapa[r.zoneCode] = t;
    }
    if (Object.keys(mapa).length > 0) out[kind] = mapa;
  }
  return out;
}
