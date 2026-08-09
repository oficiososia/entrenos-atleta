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
 * dice "no tienes umbrales" para siempre, sin un solo log.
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
 * ---------------------------------------------------------------------------
 * `athlete_zone_overrides` SÍ SE LEE — CUANDO LA MIGRACIÓN ESTÁ APLICADA
 *
 * Cuando el entrenador retoca UNA zona a mano (`upsertZoneOverride`,
 * `entrenos-online/app/(app)/athletes/actions.ts`), ese valor MANDA sobre el
 * calculado. Antes aquí no se veía. Ahora sí, gracias a la policy de SELECT
 * `athlete_zone_overrides_athlete_read`
 * (`supabase/migrations/20260809140000_athlete_zone_overrides_athlete_read.sql`
 * de ESTE repo). La policy del coach (`athlete_zone_overrides_coach_rw`) sigue
 * intacta y el atleta NO tiene escritura: el override es decisión suya.
 *
 * DEGRADACIÓN (por eso el código de abajo no asume nada): esa migración se
 * aplica A MANO en el dashboard. Mientras no lo esté, el SELECT no falla —
 * devuelve CERO filas por RLS — y la salida es IDÉNTICA a la de antes (todo
 * calculado). Y si la consulta llegara a fallar de verdad (tabla ausente,
 * permiso denegado explícito, red), se captura y también se cae a calculado.
 * En ningún caso una pantalla vacía o un error al atleta.
 *
 * OJO — NO SE PUEDE DISTINGUIR desde el cliente "cero filas por RLS" de "cero
 * filas porque el coach no ha retocado nada". PostgREST devuelve `[]` en los
 * dos casos, sin código ni cabecera que los separe (es el diseño de RLS: la
 * fila invisible es indistinguible de la fila inexistente). Por eso NO se
 * intenta avisar de "faltan overrides": se enseña lo calculado, que es lo
 * único verdadero que tenemos.
 *
 * UNIDADES (la trampa): el coach guarda `low_value`/`high_value` en SU moneda,
 * la misma de `zones` — segundos para natación/carrera, **W/kg** para
 * ciclismo. Verificado en `upsertZoneOverride` ("Ciclismo (2): low/high en
 * W/kg") y en el formulario que los escribe
 * (`entrenos-online/components/athletes/athlete-zones-table.tsx`: "Usa
 * decimales en W/kg, p.ej. 3.80" / `mmssToSeconds` para pace). Por eso el
 * override se aplica SOLO a `zones`. `wattZones` (vatios absolutos) es una
 * salida propia de ESTA app que el modelo del coach no contempla, así que se
 * queda CALCULADA desde el FTP: derivarla del override multiplicando por el
 * peso sería inventarse un número que el entrenador nunca escribió. Limitación
 * declarada, no bug — ver `AthleteDisciplineZones.wattZones`.
 *
 * LO QUE ESTA RUTA SIGUE SIN VER (limitación honesta, no bug):
 *   · `athlete_thresholds` — coach-only, sin policy para el atleta.
 *   · `athlete_discipline_levels` y `level_thresholds`, o sea el escalón
 *     "nivel" de la cascada (`level_thresholds.z4_*`): un atleta con nivel
 *     pero sin umbral propio ve zonas en la app del entrenador y "falta el
 *     umbral" en la suya.
 * Se cierran igual que se cerró esta: una policy de lectura para el atleta, o
 * la vista `athlete_prescription` del plan de convergencia (F1). Hasta
 * entonces se declara el hueco; no se rellena con un número inventado.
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

/**
 * Fila de `athlete_zone_overrides` — el retoque MANUAL del entrenador sobre
 * UNA zona concreta. Espeja `OverrideRow` de
 * `entrenos-online/lib/athletes/zones-queries.ts`.
 *
 * `low_value`/`high_value` van en la MONEDA DEL ENTRENADOR (segundos de ritmo
 * en natación/carrera, W/kg en ciclismo) y son nullable POR SEPARADO, así que
 * el merge es campo a campo. Ver el bloque de UNIDADES en la cabecera.
 */
export interface ZoneOverrideRow {
  discipline_id: number;
  zone_code: string;
  low_value: number | null;
  high_value: number | null;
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
   *
   * ES LA ÚNICA SALIDA A LA QUE SE APLICAN LOS OVERRIDES del entrenador: las
   * zonas que él retocó a mano llevan `source: "override"`; el resto no llevan
   * `source` (undefined = calculada desde el umbral). Ver el bloque de
   * UNIDADES en la cabecera del fichero.
   */
  zones: ZoneRange[];
  /**
   * Ciclismo: los MISMOS 8 rangos expresados en vatios absolutos, que es lo
   * que marca el ciclo-computador del atleta. No es otro cálculo: los
   * `pct_*` son fracciones del umbral y valen en cualquier unidad lineal.
   * `[]` en natación/carrera y cuando no hay FTP.
   *
   * SIEMPRE CALCULADA, nunca con override: el entrenador escribe sus overrides
   * de ciclismo en W/kg, no en vatios. Convertirlos multiplicando por el peso
   * daría un número que él nunca tecleó. Si una zona de bici sale con
   * `source: "override"` en `zones`, su gemela de `wattZones` puede NO
   * coincidir — es esperado, y por eso el flag está expuesto.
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
  /**
   * Retoques manuales del entrenador (`athlete_zone_overrides`). Opcional: sin
   * él —o vacío, que es lo que devuelve la BD mientras la policy de lectura no
   * esté aplicada— la salida es exactamente la de antes, todo calculado.
   */
  overrides?: ReadonlyArray<ZoneOverrideRow>;
}): AthleteDisciplineZones[] {
  const defsByDiscipline = new Map<number, ZoneDefinitionRow[]>();
  for (const d of input.definitions) {
    const arr = defsByDiscipline.get(d.discipline_id) ?? [];
    arr.push(d);
    defsByDiscipline.set(d.discipline_id, arr);
  }

  // Overrides indexados por (discipline_id, zone_code) — la PK de la tabla.
  // Se descartan las filas con AMBOS extremos a null: no dicen nada y marcarlas
  // como "override" sería mentir sobre un rango que sigue siendo el calculado.
  const overrideByKey = new Map<string, ZoneOverrideRow>();
  for (const o of input.overrides ?? []) {
    if (o.low_value == null && o.high_value == null) continue;
    overrideByKey.set(`${o.discipline_id}:${o.zone_code}`, o);
  }

  const result: AthleteDisciplineZones[] = [];

  for (const [disciplineId, definitions] of defsByDiscipline) {
    const kind = DISCIPLINE_KIND_BY_ID[disciplineId];
    if (!kind) continue;

    const effective = resolveThreshold(kind, input.thresholds);

    const calculated = computeAthleteZones({
      discipline: kind,
      thresholdPaceSeconds: effective.paceSeconds,
      thresholdCyclingDecimal: effective.cyclingDecimal,
      definitions,
    });

    // Overrides del entrenador (máxima precedencia), MERGE CAMPO A CAMPO:
    // `low_value` y `high_value` son nullable por separado, así que un
    // override que solo trae el extremo bajo NO debe borrar el alto calculado.
    // Misma regla que el coach (`entrenos-online/lib/athletes/zones-queries.ts`).
    //
    // Si `calculated` está vacío (falta el umbral) no hay nada sobre lo que
    // mergear y el override no se aplica — también igual que el coach: un
    // override es un RETOQUE de un rango, no un rango completo por sí solo.
    const zones =
      overrideByKey.size === 0
        ? calculated
        : calculated.map<ZoneRange>((z) => {
            const ov = overrideByKey.get(`${disciplineId}:${z.zoneCode}`);
            if (ov == null) return z;
            return {
              ...z,
              low: ov.low_value ?? z.low,
              high: ov.high_value ?? z.high,
              // `ZoneSource` de `@/lib/zones`. Solo se marca lo que VIENE del
              // entrenador; las calculadas se dejan SIN `source` (undefined)
              // para que la salida sin overrides sea idéntica a la de siempre.
              source: "override",
            };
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
 * `/zonas` ya los tiene cargados para el formulario — no se repite la consulta.
 *
 * La segunda consulta, `athlete_zone_overrides`, va EN PARALELO y es
 * best-effort: si no hay policy (migración sin aplicar) o falla, se cae a las
 * zonas calculadas. Ver `fetchZoneOverrides`.
 */
export async function getAthleteZones(
  supabase: SC,
  thresholds: AthleteThresholdInput,
  options?: {
    /**
     * `athletes.id` del atleta logueado. OPCIONAL: la policy
     * `athlete_zone_overrides_athlete_read` ya filtra por
     * `fn_athlete_is_self(athlete_id)`, así que sin este dato la consulta sigue
     * devolviendo solo lo del atleta. Pasarlo añade un cinturón de seguridad
     * para el único caso raro en que RLS no bastaría: un usuario que sea a la
     * vez COACH y atleta veria además, por la policy `_coach_rw`, los
     * overrides de SUS atletas.
     */
    athleteId?: string | null;
  },
): Promise<AthleteDisciplineZones[]> {
  const [definitions, overrides] = await Promise.all([
    fetchZoneDefinitions(supabase),
    fetchZoneOverrides(supabase, options?.athleteId ?? null),
  ]);

  if (definitions == null) return [];

  return buildAthleteZones({ thresholds, definitions, overrides });
}

async function fetchZoneDefinitions(
  supabase: SC,
): Promise<ZoneDefinitionRow[] | null> {
  const { data, error } = await supabase
    .from("zone_definitions")
    .select("discipline_id, zone_code, label, pct_low, pct_high, order_index")
    .order("order_index", { ascending: true });

  if (error) {
    console.error("[zones-queries.getAthleteZones] zone_definitions", error);
    return null;
  }
  return (data ?? []) as ZoneDefinitionRow[];
}

/**
 * Los retoques manuales del entrenador. NUNCA lanza y NUNCA tumba la pantalla:
 * ante cualquier problema devuelve `[]`, que es exactamente "no hay overrides"
 * → todo calculado, el comportamiento de siempre.
 *
 * Los tres modos de fallo, y por qué los tres acaban en `[]`:
 *   1. Migración NO aplicada → el atleta no tiene policy de SELECT → PostgREST
 *      devuelve `[]` SIN error. Indistinguible de "el coach no ha retocado
 *      nada" (ver la cabecera del fichero). Degradación limpia.
 *   2. Error explícito (tabla ausente, `permission denied`, red) → se registra
 *      y se sigue. Las zonas calculadas son un dato bueno; perderlas enteras
 *      por no poder leer un retoque opcional sería peor.
 *   3. Excepción cruda del cliente → el `try/catch` la come por el mismo motivo.
 */
async function fetchZoneOverrides(
  supabase: SC,
  athleteId: string | null,
): Promise<ZoneOverrideRow[]> {
  try {
    let query = supabase
      .from("athlete_zone_overrides")
      .select("discipline_id, zone_code, low_value, high_value");

    if (athleteId != null) query = query.eq("athlete_id", athleteId);

    const { data, error } = await query;

    if (error) {
      console.error(
        "[zones-queries.getAthleteZones] athlete_zone_overrides",
        error,
      );
      return [];
    }
    return (data ?? []) as ZoneOverrideRow[];
  } catch (err) {
    console.error(
      "[zones-queries.getAthleteZones] athlete_zone_overrides (throw)",
      err,
    );
    return [];
  }
}
