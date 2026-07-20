/**
 * Lógica PURA de PROPUESTA de umbral atleta→coach.
 *
 * Antes este fichero se llamaba `threshold-mirror.ts` y hacía un espejo de
 * verdad: escribía el valor del atleta directamente en `athlete_thresholds`
 * (commit `06f0fa3`). Eso se ha revertido a propósito — "espejo" ya no
 * describe lo que pasa, de ahí el rename. El motivo está abajo.
 *
 * CONTEXTO. Dos tablas del MISMO proyecto Supabase guardan el mismo concepto
 * físico con propósitos distintos:
 *   - `athlete_thresholds` (una fila por disciplina) — CANÓNICA. Alimenta las
 *     zonas Z1-Z8 con las que el COACH planifica. Solo la escribe el coach
 *     (policy `athlete_thresholds_coach_rw`).
 *   - `athlete_physiology` (una fila por atleta) — alimenta TSS/PMC de Strava
 *     en esta app. Ciclismo en vatios ABSOLUTOS (Strava reporta potencia
 *     normalizada en W, no W/kg).
 *
 * `entrenos-online/lib/athletes/threshold-sync.ts` (repo coach) ya espeja
 * coach→atleta (`athlete_thresholds → athlete_physiology`). Faltaba el camino
 * inverso: si el atleta se remide y guarda `/zonas`, el coach no se entera y
 * sigue planificando con umbrales viejos.
 *
 * DECISIÓN DE PRODUCTO: GANA EL ENTRENADOR. El valor del atleta NO sobrescribe
 * `athlete_thresholds` — pisaría al coach en silencio, que es peor que el
 * problema original. Se registra como PROPUESTA en
 * `athlete_threshold_proposals` vía la RPC `athlete_propose_threshold`
 * (SECURITY DEFINER, única superficie de escritura del atleta — ver
 * `entrenos-online/supabase/migrations/20260720120000_athlete_threshold_proposals.sql`).
 * El coach la ve en su panel de umbrales y decide si la adopta.
 *
 * Solo 3 de los 5 campos de `athlete_physiology` tienen contraparte real en
 * `athlete_thresholds` (esa tabla no guarda campos de FC — confirmado por
 * `entrenos-online/app/(app)/athletes/[id]/physiology-actions.ts:20-22`):
 *   - `css_swim_s_per_100m`   (seg/100m) ↔ `threshold_pace_seconds`      (natación, discipline_id=1)
 *   - `threshold_pace_s_per_km` (seg/km) ↔ `threshold_pace_seconds`      (carrera,  discipline_id=3)
 *   - `ftp_watts`           (W absolutos) ↔ `threshold_cycling_decimal`  (ciclismo, discipline_id=2, W/kg)
 * `threshold_hr` / `max_hr` NO tienen contraparte — nunca se proponen.
 *
 * Este módulo NO toca DB ni importa nada de servidor/cliente — mismo criterio
 * que `threshold-sync.ts` del coach: plano, importable desde Server
 * Components, Client Components y Server Actions por igual.
 */

/** IDs de `disciplines` (fijos, misma BD compartida — ver `entrenos-online/lib/zones.ts:34`). */
export const DISCIPLINE_ID = {
  natacion: 1,
  ciclismo: 2,
  carrera: 3,
} as const;

export type ProposalDisciplineCode = keyof typeof DISCIPLINE_ID;

/**
 * Campos de `athlete_physiology` a proponer en ESTE guardado.
 *
 * Convención: `undefined` (clave ausente) = "no proponer nada para esta
 * disciplina" (no cambió, o esta acción no la toca — p.ej. `applyModeledFtp`
 * solo cambia ciclismo). Un `null` explícito se trata exactamente igual que
 * `undefined` (ver `buildThresholdProposals`): NUNCA se propaga un null, para
 * no proponerle al coach que borre un umbral que ya tiene guardado.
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

/** Una propuesta lista para mandar a `athlete_propose_threshold`. */
export interface ThresholdProposal {
  disciplineId: number;
  disciplineCode: ProposalDisciplineCode;
  /** Natación (seg/100m) o carrera (seg/km). Null en ciclismo. */
  proposedPaceSeconds: number | null;
  /** Ciclismo — FTP en W/kg. Null en natación/carrera. */
  proposedCyclingDecimal: number | null;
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
 * A partir de lo que cambió en `athlete_physiology`, calcula las propuestas
 * de umbral a registrar para el coach.
 *
 * Parcial y no destructivo:
 *   - Un campo `undefined`/`null` NO genera propuesta — nunca se propone un
 *     null (nunca se le sugiere al coach que borre lo que tiene).
 *   - Ciclismo se omite si no se puede derivar W/kg (típicamente por falta de
 *     `bodyWeightKg`) — mismo criterio: mejor no proponer nada que proponerle
 *     al coach un ancla de zonas incorrecta.
 */
export function buildThresholdProposals(
  input: PhysiologyChangeInput,
): ThresholdProposal[] {
  const proposals: ThresholdProposal[] = [];

  if (input.cssSwimSPer100m != null) {
    proposals.push({
      disciplineId: DISCIPLINE_ID.natacion,
      disciplineCode: "natacion",
      proposedPaceSeconds: input.cssSwimSPer100m,
      proposedCyclingDecimal: null,
    });
  }

  if (input.thresholdPaceSPerKm != null) {
    proposals.push({
      disciplineId: DISCIPLINE_ID.carrera,
      disciplineCode: "carrera",
      proposedPaceSeconds: input.thresholdPaceSPerKm,
      proposedCyclingDecimal: null,
    });
  }

  if (input.ftpWatts != null) {
    const wkg = deriveCyclingWkg(input.ftpWatts, input.bodyWeightKg);
    if (wkg != null) {
      proposals.push({
        disciplineId: DISCIPLINE_ID.ciclismo,
        disciplineCode: "ciclismo",
        proposedPaceSeconds: null,
        proposedCyclingDecimal: wkg,
      });
    }
  }

  return proposals;
}
