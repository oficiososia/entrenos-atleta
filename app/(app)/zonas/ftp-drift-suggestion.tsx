import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMmpForAthlete } from "@/lib/strava/cached-queries";
import { getAthleteThresholds } from "@/lib/strava/metrics-sql";
import { fitPowerDurationModel } from "@/lib/strava/power-duration";

import { FtpDriftBanner } from "./ftp-drift-banner";

/**
 * Server component que carga el modelo PDC para el atleta y, si el drift
 * vs. su FTP actual supera ±3%, renderiza el banner CTA.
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

  const model = fitPowerDurationModel(mmp.current);
  if (!model) return null;
  if (thresholds.ftpWatts == null || thresholds.ftpWatts <= 0) {
    // Si aún no hay FTP guardado, sugerimos uno via banner sin comparación de drift.
    return (
      <FtpDriftBanner
        modeledFtp={model.mFtp}
        currentFtp={0}
        driftPct={100}
      />
    );
  }

  const drift = (model.mFtp - thresholds.ftpWatts) / thresholds.ftpWatts;
  if (Math.abs(drift) <= 0.03) return null;

  return (
    <FtpDriftBanner
      modeledFtp={model.mFtp}
      currentFtp={thresholds.ftpWatts}
      driftPct={Math.round(drift * 100)}
    />
  );
}
