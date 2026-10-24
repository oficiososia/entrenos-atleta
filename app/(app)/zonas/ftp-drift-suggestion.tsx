import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMmpForAthlete } from "@/lib/actividades/cached-queries";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";

import { FtpDriftBanner } from "./ftp-drift-banner";

/**
 * Server component que carga el modelo PDC para el atleta y, si el drift
 * vs. el FTP de su entrenador supera ±3%, le ofrece proponérselo.
 *
 * Va envuelto en <Suspense> en `page.tsx` porque carga MMP de 90d (cache hours).
 *
 * Si las salidas no se pudieron leer, no sugiere nada y LO DICE en una línea.
 * Callarse —lo que hace `MaxHrSuggestion` ante un fallo— aquí no vale: esta
 * tarjeta calla también cuando el FTP está bien (deriva ≤ ±3%), así que su
 * silencio se lee como «tu FTP está al día», y eso no se ha comprobado.
 */
export async function FtpDriftSuggestion() {
  const athlete = await requireAthlete();
  const supabase = await createClient();

  // Se compara con el FTP de su ENTRENADOR —el de sus zonas—, no con el que
  // tuviera escrito en physiology: lo que se le ofrece es proponérselo.
  const [lectura, vigentes] = await Promise.all([
    getMmpForAthlete(athlete.id, 90),
    getUmbralesVigentes(
      supabase,
      athlete.id,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
    ),
  ]);
  if (!lectura.ok) {
    return (
      <p role="alert" className="mb-4 text-sm text-[color:var(--color-danger-text)]">
        No se pudo comprobar tu FTP con tus salidas.
      </p>
    );
  }
  if (!vigentes) return null;
  const ftpVigente = vigentes.ftpWatts;

  const model = fitPowerDurationModel(lectura.actual.puntos);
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
