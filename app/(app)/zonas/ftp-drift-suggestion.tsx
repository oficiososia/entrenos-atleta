import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMmpForAthlete } from "@/lib/strava/cached-queries";
import { getAthleteThresholds } from "@/lib/strava/metrics-sql";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { fitPowerDurationModel } from "@/lib/strava/power-duration";

import { FtpDriftBanner } from "./ftp-drift-banner";

/**
 * Server component que carga el modelo PDC para el atleta y, si el drift
 * vs. el FTP de su entrenador supera ±3%, le ofrece proponérselo.
 *
 * Va envuelto en <Suspense> en `page.tsx` porque carga MMP de 90d (cache hours).
 */
export async function FtpDriftSuggestion() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  const [mmp, thresholds] = await Promise.all([
    getMmpForAthlete(athlete.id, 90),
    getAthleteThresholds(supabase, athlete.id),
  ]);
  // Se compara con el FTP de su ENTRENADOR —el de sus zonas—, no con el que
  // tuviera escrito en physiology: lo que se le ofrece es proponérselo.
  const zonas = await getAthleteZones(supabase, athlete.id, {
    ftpWattsEspejo: thresholds.ftpWatts,
    bodyWeightKg:
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
  });
  if (!zonas) return null;
  const ftpVigente =
    zonas.find((z) => z.disciplineKind === "ciclismo")?.thresholdWatts ?? null;

  const model = fitPowerDurationModel(mmp.current);
  if (!model) return null;
  if (ftpVigente == null || ftpVigente <= 0) {
    // Si aún no hay FTP guardado, sugerimos uno via banner sin comparación de drift.
    return (
      <FtpDriftBanner
        modeledFtp={model.mFtp}
        currentFtp={0}
        driftPct={100}
      />
    );
  }

  const drift = (model.mFtp - ftpVigente) / ftpVigente;
  if (Math.abs(drift) <= 0.03) return null;

  return (
    <FtpDriftBanner
      modeledFtp={model.mFtp}
      currentFtp={ftpVigente}
      driftPct={Math.round(drift * 100)}
    />
  );
}
