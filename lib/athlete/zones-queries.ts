import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  DISCIPLINE_KIND_BY_ID,
  computeAthleteZones,
  type DisciplineKind,
  type ZoneRange,
} from "@/lib/zones";
import { deriveCyclingWkg } from "@/lib/athlete/threshold-proposal";

type SC = SupabaseClient<Database>;

/**
 * Traduce los umbrales del atleta a las 8 zonas Z1–Z8 que su entrenador
 * prescribe. Espeja `entrenos-online/lib/athletes/zones-queries.ts` en
 * criterio, con UNA diferencia de fuente obligada por RLS (ver abajo).
 *
 * El cálculo NO vive aquí: lo hace `@/lib/zones` (`computeAthleteZones`), que
 * es copia literal del módulo del entrenador. Este fichero solo resuelve
 * "¿qué umbral tiene el atleta y en qué moneda?" y se lo da hecho.
 *
 * ---------------------------------------------------------------------------
 * POR QUÉ NO LEEMOS `athlete_thresholds` (la tabla canónica del entrenador)
 *
 * Su única policy es `athlete_thresholds_coach_rw`
 * (`entrenos-online/supabase/migrations/20260528000000_athlete_thresholds_and_zones.sql`):
 * `using (... a.coach_id = auth.uid())`. Con la sesión del ATLETA ese SELECT
 * no da error — devuelve CERO filas. Leer de ahí produciría una pantalla que
 * dice "no tienes umbrales" para siempre, sin un solo log. Lo mismo pasa con
 * `athlete_zone_overrides`, `athlete_discipline_levels` y `level_thresholds`.
 *
 * La fuente que el atleta SÍ puede leer es `athlete_physiology` (policies
 * `athlete_physiology_athlete_read` / `_write`, migración
 * `20260602120000_pmc_autopair_coach_visibility.sql` de ESTE repo), que es la
 * misma tabla que edita el formulario de `/zonas`. Y no es una fuente
 * paralela: el entrenador ESPEJA `athlete_thresholds → athlete_physiology` en
 * cada guardado suyo (`buildPhysiologyMirror`, `entrenos-online/lib/athletes/threshold-sync.ts`),
 * y el atleta le devuelve sus cambios como PROPUESTA
 * (`lib/athlete/threshold-proposal.ts`). Son los números del entrenador; solo
 * cambia la tabla por la que entran.
 *
 * Efecto secundario deseable: la tabla de zonas reacciona al formulario de
 * arriba en el mismo guardado — metes tu umbral, ves tus zonas.
 *
 * LO QUE ESTA RUTA NO VE (limitación honesta, no bug):
 *   · `athlete_zone_overrides` — si el entrenador retoca UNA zona a mano, aquí
 *     se sigue viendo la calculada. Hoy la tabla tiene 0 filas.
 *   · el escalón "nivel" de la cascada (`level_thresholds.z4_*`) — un atleta
 *     con nivel pero sin umbral propio ve zonas en la app del entrenador y
 *     "falta el umbral" en la suya.
 * Ambas se cierran igual: una policy de lectura para el atleta, o la vista
 * `athlete_prescription` del plan de convergencia (F1). Hasta entonces se
 * declara el hueco; no se rellena con un número inventado.
 * ---------------------------------------------------------------------------
 */

/** Umbrales del atleta tal y como los guarda `athlete_physiology` + su peso. */
export interface AthleteThresholdInput {
  /** Natación: CSS en seg/100m. Misma cantidad física que el umbral del coach. */
  cssSwimSPer100m: number | null;
  /** Carrera: ritmo umbral en seg/km. Misma cantidad física. */
  thresholdPaceSPerKm: number | null;
  /** Ciclismo: FTP en vatios ABSOLUTOS (el coach lo guarda en W/kg). */
  ftpWatts: number | null;
  /** `athletes.body_weight_kg` — necesario para traducir vatios ↔ W/kg. */
  bodyWeightKg: number | null;
}

/** Fila de `zone_definitions` (los % son fracción del umbral). */
export interface ZoneDefinitionRow {
  discipline_id: number;
  zone_code: string;
  label: string | null;
  pct_low: number;
  pct_high: number;
  order_index: number;
}

export interface AthleteDisciplineZones {
  disciplineId: number;
  disciplineKind: DisciplineKind;
  /** Umbral efectivo en seg (natación/carrera). `null` si no está informado. */
  thresholdPaceSeconds: number | null;
  /** Umbral efectivo en W/kg (ciclismo). `null` si falta FTP o falta el peso. */
  thresholdCyclingDecimal: number | null;
  /** Ciclismo: FTP en vatios absolutos. `null` si no está informado. */
  thresholdWatts: number | null;
  /**
   * Los 8 rangos en la MONEDA DEL ENTRENADOR (segundos de ritmo, o W/kg).
   * `[]` cuando falta el umbral — nunca ceros.
   */
  zones: ZoneRange[];
  /**
   * Ciclismo: los MISMOS 8 rangos expresados en vatios absolutos, que es lo
   * que marca el ciclo-computador del atleta. No es otro cálculo: los
   * `pct_*` son fracciones del umbral y valen en cualquier unidad lineal.
   * `[]` en natación/carrera y cuando no hay FTP.
   */
  wattZones: ZoneRange[];
}

/**
 * Umbral efectivo de una disciplina, en la moneda que espera
 * `computeAthleteZones`. Es el único punto donde se decide qué columna de
 * `athlete_physiology` alimenta a qué disciplina — cruzarlas produciría una
 * tabla plausible y falsa (ritmo de carrera pintado como natación, por
 * ejemplo), así que vive aquí y solo aquí.
 */
function resolveThreshold(
  kind: DisciplineKind,
  input: AthleteThresholdInput,
): {
  paceSeconds: number | null;
  cyclingDecimal: number | null;
  watts: number | null;
} {
  switch (kind) {
    case "natacion":
      return {
        paceSeconds: positive(input.cssSwimSPer100m),
        cyclingDecimal: null,
        watts: null,
      };
    case "carrera":
      return {
        paceSeconds: positive(input.thresholdPaceSPerKm),
        cyclingDecimal: null,
        watts: null,
      };
    case "ciclismo": {
      const watts = positive(input.ftpWatts);
      return {
        paceSeconds: null,
        // `deriveCyclingWkg` es la MISMA función que usa la propuesta de
        // umbral al coach (y copia exacta de la suya en threshold-sync.ts):
        // vatios ÷ peso, 2 decimales. Sin peso devuelve null y la fila de
        // W/kg simplemente no sale.
        cyclingDecimal: deriveCyclingWkg(watts, input.bodyWeightKg),
        watts,
      };
    }
  }
}

function positive(n: number | null | undefined): number | null {
  return n != null && Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Núcleo PURO: umbrales + definiciones → las 3 disciplinas con sus zonas.
 * Separado de la consulta para poder fijarlo con tests.
 *
 * Devuelve SIEMPRE todas las disciplinas que tengan `zone_definitions` (mismo
 * criterio que el entrenador), aunque no haya umbral: quien pinta necesita
 * saber que la disciplina existe y que le falta el dato, no que no existe.
 */
export function buildAthleteZones(input: {
  thresholds: AthleteThresholdInput;
  definitions: ReadonlyArray<ZoneDefinitionRow>;
}): AthleteDisciplineZones[] {
  const defsByDiscipline = new Map<number, ZoneDefinitionRow[]>();
  for (const d of input.definitions) {
    const arr = defsByDiscipline.get(d.discipline_id) ?? [];
    arr.push(d);
    defsByDiscipline.set(d.discipline_id, arr);
  }

  const result: AthleteDisciplineZones[] = [];

  for (const [disciplineId, definitions] of defsByDiscipline) {
    const kind = DISCIPLINE_KIND_BY_ID[disciplineId];
    if (!kind) continue;

    const effective = resolveThreshold(kind, input.thresholds);

    const zones = computeAthleteZones({
      discipline: kind,
      thresholdPaceSeconds: effective.paceSeconds,
      thresholdCyclingDecimal: effective.cyclingDecimal,
      definitions,
    });

    // Los mismos % sobre el FTP en vatios. `computeAthleteZones` no sabe de
    // unidades: multiplica por la fracción. Por eso vale llamarlo dos veces.
    const wattZones =
      kind === "ciclismo" && effective.watts != null
        ? computeAthleteZones({
            discipline: kind,
            thresholdCyclingDecimal: effective.watts,
            definitions,
          })
        : [];

    result.push({
      disciplineId,
      disciplineKind: kind,
      thresholdPaceSeconds: effective.paceSeconds,
      thresholdCyclingDecimal: effective.cyclingDecimal,
      thresholdWatts: effective.watts,
      zones,
      wattZones,
    });
  }

  // Orden estable por discipline_id (natación, ciclismo, carrera) — igual que
  // el entrenador, para que las dos apps enseñen las disciplinas en el mismo orden.
  result.sort((a, b) => a.disciplineId - b.disciplineId);
  return result;
}

/**
 * Lee `zone_definitions` (las 24 filas: 8 zonas × 3 disciplinas) y devuelve
 * las zonas del atleta ya calculadas.
 *
 * `zone_definitions` es legible por cualquier usuario autenticado
 * (policy `zone_definitions_read`, `using (true)`): es una tabla de
 * definiciones, no de datos personales.
 *
 * Los umbrales se pasan por parámetro en vez de consultarse aquí porque
 * `/zonas` ya los tiene cargados para el formulario — una consulta, no dos.
 */
export async function getAthleteZones(
  supabase: SC,
  thresholds: AthleteThresholdInput,
): Promise<AthleteDisciplineZones[]> {
  const { data, error } = await supabase
    .from("zone_definitions")
    .select("discipline_id, zone_code, label, pct_low, pct_high, order_index")
    .order("order_index", { ascending: true });

  if (error) {
    console.error("[zones-queries.getAthleteZones] zone_definitions", error);
    return [];
  }

  return buildAthleteZones({
    thresholds,
    definitions: (data ?? []) as ZoneDefinitionRow[],
  });
}
