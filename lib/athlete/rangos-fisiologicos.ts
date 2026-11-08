/**
 * Rangos fisiológicamente plausibles de lo que el atleta escribe en /zonas
 * (QA 8-nov, N-02: FTP 5 W, ritmo 0:10 /km y FC umbral 250 con máxima 90 se
 * aceptaban). Lo usa `saveAthletePhysiology` (`app/(app)/zonas/actions.ts`).
 * Anchos a propósito: cortan lo imposible, no lo raro. Cifras de doctrina
 * (límites duros), no de entrenamiento.
 */

export const RANGOS = {
  ftpWatts: { min: 40, max: 700, texto: "El FTP debe estar entre 40 y 700 W." },
  /** s/km: de 2:00 (récord mundial ≈ 2:30 en 1500) a 10:00. */
  ritmoUmbral: { min: 120, max: 600, texto: "El ritmo umbral debe estar entre 2:00 y 10:00 /km." },
  /** s/100 m: de 0:50 a 3:00. */
  css: { min: 50, max: 180, texto: "El CSS debe estar entre 0:50 y 3:00 /100 m." },
  fcUmbral: { min: 80, max: 215, texto: "La FC umbral debe estar entre 80 y 215 lpm." },
  fcMaxima: { min: 100, max: 230, texto: "La FC máxima debe estar entre 100 y 230 lpm." },
} as const;

/** El primer motivo por el que lo escrito no es plausible, o `null`. */
export function validarFisiologia(v: {
  ftpWatts: number | null;
  thresholdPaceSPerKm: number | null;
  cssSwimSPer100m: number | null;
  thresholdHr: number | null;
  maxHr: number | null;
}): string | null {
  const fuera = (x: number | null, r: { min: number; max: number }) => x != null && (x < r.min || x > r.max);
  if (fuera(v.ftpWatts, RANGOS.ftpWatts)) return RANGOS.ftpWatts.texto;
  if (fuera(v.thresholdPaceSPerKm, RANGOS.ritmoUmbral)) return RANGOS.ritmoUmbral.texto;
  if (fuera(v.cssSwimSPer100m, RANGOS.css)) return RANGOS.css.texto;
  if (fuera(v.thresholdHr, RANGOS.fcUmbral)) return RANGOS.fcUmbral.texto;
  if (fuera(v.maxHr, RANGOS.fcMaxima)) return RANGOS.fcMaxima.texto;
  if (v.thresholdHr != null && v.maxHr != null && v.thresholdHr > v.maxHr) {
    return "La FC umbral no puede ser mayor que tu FC máxima.";
  }
  return null;
}
