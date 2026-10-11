/**
 * Lógica PURA de PROPUESTA de umbral atleta→entrenador.
 *
 * MANDA EL ENTRENADOR. El umbral de cada disciplina vive en
 * `athlete_thresholds` (lo escribe él) y `athlete_physiology` es su espejo de
 * un solo sentido para el TSS. El atleta NO escribe ninguna de las dos: lo que
 * teclea en /zonas se registra como PROPUESTA en `athlete_threshold_proposals`
 * vía la RPC `athlete_propose_threshold` (SECURITY DEFINER, su única
 * superficie de escritura —
 * `entrenos-online/supabase/migrations/20260720120000_athlete_threshold_proposals.sql`)
 * y el entrenador la adopta o la descarta desde su panel de umbrales.
 *
 * HISTORIA (2026-10-11). Hasta hoy el atleta escribía physiology y ADEMÁS
 * proponía, pero solo lo que cambiaba respecto a SU PROPIA fila anterior de
 * physiology. Un valor tecleado antes de que existieran las propuestas, o
 * vuelto a guardar igual, no se proponía nunca —el atleta real f9c8… llevaba
 * desde el 29-ago con 193 W y 3:40/km que su entrenador no había visto: 0
 * propuestas en la base— y cualquier fallo de la RPC se tragaba con un
 * `console.warn`. Ahora se compara con lo VIGENTE (el umbral del entrenador,
 * el que ve en sus zonas) y un fallo se le dice.
 *
 * Solo 3 de los 5 campos de /zonas tienen contraparte en `athlete_thresholds`:
 *   - CSS (seg/100m)           ↔ `threshold_pace_seconds`     (natación, 1)
 *   - ritmo umbral (seg/km)    ↔ `threshold_pace_seconds`     (carrera,  3)
 *   - FTP (W absolutos)        ↔ `threshold_cycling_decimal`  (ciclismo, 2, W/kg)
 * La FC umbral y la máxima no tienen contraparte: son del atleta y se guardan
 * en physiology sin pasar por aquí.
 *
 * Sin DB ni imports de servidor/cliente.
 */

/** IDs de `disciplines` (fijos, misma BD compartida — ver `entrenos-online/lib/zones.ts:34`). */
export const DISCIPLINE_ID = {
  natacion: 1,
  ciclismo: 2,
  carrera: 3,
} as const;

export type ProposalDisciplineCode = keyof typeof DISCIPLINE_ID;

/** Los tres umbrales en la moneda de /zonas (segundos y vatios absolutos). */
export interface UmbralesEnPantalla {
  cssSwimSPer100m: number | null;
  thresholdPaceSPerKm: number | null;
  ftpWatts: number | null;
}

export interface PropuestaInput {
  /** Lo que el atleta acaba de escribir. `null` = campo vacío: no se propone nada. */
  escrito: UmbralesEnPantalla;
  /** Lo vigente: el umbral efectivo que le prescribe su entrenador hoy. */
  vigente: UmbralesEnPantalla;
  /** `athletes.body_weight_kg` — para pasar vatios a W/kg. */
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

export interface PropuestasCalculadas {
  propuestas: ThresholdProposal[];
  /**
   * El atleta cambió su FTP pero no sabemos su peso: no se puede pasar a W/kg,
   * que es la moneda del entrenador. Antes esto se omitía en silencio; ahora
   * quien llama lo tiene que decir.
   */
  ftpSinPeso: boolean;
}

/** W/kg × peso(kg) → vatios absolutos (redondeado). Copia de `threshold-sync.ts` del entrenador. */
export function deriveCyclingWatts(
  wkg: number | null,
  bodyWeightKg: number | null,
): number | null {
  if (wkg == null || !Number.isFinite(wkg) || wkg <= 0) return null;
  if (
    bodyWeightKg == null ||
    !Number.isFinite(bodyWeightKg) ||
    bodyWeightKg <= 0
  ) {
    return null;
  }
  return Math.round(wkg * bodyWeightKg);
}

/** Vatios absolutos ÷ peso(kg) → W/kg (2 decimales). Copia de `threshold-sync.ts` del entrenador. */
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

function cambia(escrito: number | null, vigente: number | null): escrito is number {
  return escrito != null && escrito > 0 && escrito !== vigente;
}

/**
 * Qué proponerle al entrenador: cada umbral escrito que difiere del vigente.
 * Un campo vacío no propone nada (nunca se le sugiere borrar su umbral).
 */
export function buildThresholdProposals(
  input: PropuestaInput,
): PropuestasCalculadas {
  const { escrito, vigente } = input;
  const propuestas: ThresholdProposal[] = [];
  let ftpSinPeso = false;

  if (cambia(escrito.cssSwimSPer100m, vigente.cssSwimSPer100m)) {
    propuestas.push({
      disciplineId: DISCIPLINE_ID.natacion,
      disciplineCode: "natacion",
      proposedPaceSeconds: escrito.cssSwimSPer100m,
      proposedCyclingDecimal: null,
    });
  }

  if (cambia(escrito.thresholdPaceSPerKm, vigente.thresholdPaceSPerKm)) {
    propuestas.push({
      disciplineId: DISCIPLINE_ID.carrera,
      disciplineCode: "carrera",
      proposedPaceSeconds: escrito.thresholdPaceSPerKm,
      proposedCyclingDecimal: null,
    });
  }

  if (cambia(escrito.ftpWatts, vigente.ftpWatts)) {
    const wkg = deriveCyclingWkg(escrito.ftpWatts, input.bodyWeightKg);
    if (wkg == null) {
      ftpSinPeso = true;
    } else {
      propuestas.push({
        disciplineId: DISCIPLINE_ID.ciclismo,
        disciplineCode: "ciclismo",
        proposedPaceSeconds: null,
        proposedCyclingDecimal: wkg,
      });
    }
  }

  return { propuestas, ftpSinPeso };
}
