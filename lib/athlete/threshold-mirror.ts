/**
 * Lógica PURA de espejo fisiología→umbral — dirección INVERSA a
 * `entrenos-online/lib/athletes/threshold-sync.ts` (repo coach,
 * `C:\Users\migue\Desktop\entrenos-online`). ESPEJO DE ESE FICHERO: quien
 * toque un lado de esta pareja debería revisar el otro.
 *
 * Contexto (`docs/specs/app-atleta/mapa-y-divergencias.md`, repo coach,
 * sección "1. Riesgo prioritario: umbrales atleta→coach"): dos tablas del
 * MISMO proyecto Supabase guardan el mismo concepto físico con propósitos
 * distintos:
 *   - `athlete_thresholds` (una fila por disciplina) — alimenta las zonas
 *     Z1-Z8 que usa el COACH para planificar. Hasta ahora solo el coach
 *     podía escribirla (RLS `athlete_thresholds_coach_rw`).
 *   - `athlete_physiology` (una fila por atleta) — alimenta TSS/PMC de
 *     Strava en esta app. Ciclismo en vatios ABSOLUTOS (Strava reporta
 *     potencia normalizada en W, no W/kg).
 *
 * `threshold-sync.ts` (coach) ya espeja coach→atleta
 * (`athlete_thresholds → athlete_physiology`, commit `caa4169`,
 * "panel de umbrales unificado"). Este módulo hace el camino que faltaba,
 * atleta→coach: cuando el atleta guarda `/zonas`
 * (`app/(app)/zonas/actions.ts`), calcula qué fila(s) de
 * `athlete_thresholds` habría que actualizar para que las zonas del coach
 * no se queden desactualizadas en silencio.
 *
 * Solo 3 de los 5 campos de `athlete_physiology` tienen contraparte real en
 * `athlete_thresholds` (esa tabla no guarda campos de FC — confirmado por
 * `entrenos-online/app/(app)/athletes/[id]/physiology-actions.ts:20-22`):
 *   - `css_swim_s_per_100m`   (seg/100m) ↔ `threshold_pace_seconds`      (natación, discipline_id=1)
 *   - `threshold_pace_s_per_km` (seg/km) ↔ `threshold_pace_seconds`      (carrera,  discipline_id=3)
 *   - `ftp_watts`           (W absolutos) ↔ `threshold_cycling_decimal`  (ciclismo, discipline_id=2, W/kg)
 * `threshold_hr` / `max_hr` NO tienen contraparte — nunca se espejan.
 *
 * Este módulo NO toca DB ni importa nada de servidor/cliente — mismo
 * criterio que `threshold-sync.ts` del coach: plano, importable desde
 * Server Components, Client Components y Server Actions por igual.
 */

/** IDs de `disciplines` (fijos, misma BD compartida — ver `entrenos-online/lib/zones.ts:34`). */
export const DISCIPLINE_ID = {
  natacion: 1,
  ciclismo: 2,
  carrera: 3,
} as const;

export type MirrorDisciplineCode = keyof typeof DISCIPLINE_ID;

/**
 * Campos de `athlete_physiology` a espejar en ESTE guardado.
 *
 * Convención: `undefined` (clave ausente) = "no tocar esta disciplina"
 * (no cambió, o esta acción no la toca — p.ej. `applyModeledFtp` solo
 * cambia ciclismo). Un `null` explícito se trata exactamente igual que
 * `undefined` (ver `buildThresholdMirrorRows`): el espejo NUNCA propaga
 * null, para no borrar un umbral que el coach ya tenga guardado.
 */
export interface PhysiologyChangeInput {
  cssSwimSPer100m?: number | null;
  thresholdPaceSPerKm?: number | null;
  ftpWatts?: number | null;
  /**
   * `athletes.body_weight_kg` — solo relevante para ciclismo (deriva W/kg
   * desde vatios absolutos). `null` si no se conoce (atleta sin peso
   * informado). Ver nota sobre esta columna en
   * `app/(app)/zonas/actions.ts` (`extractBodyWeightKg`).
   */
  bodyWeightKg: number | null;
}

export interface ThresholdMirrorRow {
  disciplineId: number;
  disciplineCode: MirrorDisciplineCode;
  thresholdPaceSeconds: number | null;
  thresholdCyclingDecimal: number | null;
}

/**
 * Vatios absolutos ÷ peso(kg) → W/kg (2 decimales).
 *
 * Copia exacta de `deriveCyclingWkg` en `threshold-sync.ts` (repo coach) —
 * misma matemática pura, ~10 líneas, sin dependencias.
 */
export function deriveCyclingWkg(
  watts: number | null,
  bodyWeightKg: number | null,
): number | null {
  if (watts == null || !Number.isFinite(watts) || watts <= 0) return null;
  if (
    bodyWeightKg == null ||
    !Number.isFinite(bodyWeightKg) ||
    bodyWeightKg <= 0
  ) {
    return null;
  }
  return Math.round((watts / bodyWeightKg) * 100) / 100;
}

/**
 * A partir de lo que cambió en `athlete_physiology`, calcula las filas de
 * `athlete_thresholds` a upsertear.
 *
 * Parcial y no destructivo:
 *   - Un campo `undefined`/`null` NO genera fila — el espejo nunca escribe
 *     null en `athlete_thresholds` (nunca borra lo que el coach tenga).
 *   - Ciclismo se omite si no se puede derivar W/kg (típicamente por falta
 *     de `bodyWeightKg`) — mismo criterio no-destructivo: mejor omitir la
 *     disciplina que escribir un ancla de zonas incorrecta.
 */
export function buildThresholdMirrorRows(
  input: PhysiologyChangeInput,
): ThresholdMirrorRow[] {
  const rows: ThresholdMirrorRow[] = [];

  if (input.cssSwimSPer100m != null) {
    rows.push({
      disciplineId: DISCIPLINE_ID.natacion,
      disciplineCode: "natacion",
      thresholdPaceSeconds: input.cssSwimSPer100m,
      thresholdCyclingDecimal: null,
    });
  }

  if (input.thresholdPaceSPerKm != null) {
    rows.push({
      disciplineId: DISCIPLINE_ID.carrera,
      disciplineCode: "carrera",
      thresholdPaceSeconds: input.thresholdPaceSPerKm,
      thresholdCyclingDecimal: null,
    });
  }

  if (input.ftpWatts != null) {
    const wkg = deriveCyclingWkg(input.ftpWatts, input.bodyWeightKg);
    if (wkg != null) {
      rows.push({
        disciplineId: DISCIPLINE_ID.ciclismo,
        disciplineCode: "ciclismo",
        thresholdPaceSeconds: null,
        thresholdCyclingDecimal: wkg,
      });
    }
  }

  return rows;
}
