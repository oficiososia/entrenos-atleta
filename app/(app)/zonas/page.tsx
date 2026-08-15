import { Suspense } from "react";
import { Activity } from "lucide-react";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { Card, CardContent } from "@/components/ui/card";

import { PhysiologyForm, type PhysiologyInitial } from "./physiology-form";
import { FtpDriftSuggestion } from "./ftp-drift-suggestion";
import { MaxHrSuggestion } from "./max-hr-suggestion";
import { ZonesTables } from "./zones-table";

async function getPhysiology(athleteId: string): Promise<PhysiologyInitial> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("athlete_physiology")
    .select(
      "ftp_watts, threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
    .eq("athlete_id", athleteId)
    .maybeSingle();

  return {
    ftp_watts: data?.ftp_watts ?? null,
    threshold_hr: data?.threshold_hr ?? null,
    max_hr: data?.max_hr ?? null,
    threshold_pace_s_per_km: data?.threshold_pace_s_per_km ?? null,
    css_swim_s_per_100m: data?.css_swim_s_per_100m ?? null,
  };
}

/**
 * `athletes.body_weight_kg` — solo hace falta para traducir el FTP en vatios
 * a los W/kg con los que planifica el entrenador. Se lee con el MISMO cast
 * defensivo (y por el mismo motivo) que `extractBodyWeightKg` en
 * `./actions.ts`: la columna existe en la BD real desde
 * `20260701090000_athlete_profile_v2.sql` (repo coach) pero el
 * `database.types.ts` de este repo está congelado en 2026-06-02 y todavía no
 * la declara. `requireAthlete()` hace `select("*")`, así que en runtime viene.
 */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = (athlete as unknown as { body_weight_kg?: unknown })
    .body_weight_kg;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? raw
    : null;
}

export default async function ZonasPage() {
  const athlete = await requireAthlete();
  const initial = await getPhysiology(athlete.id);

  // Las zonas salen de los MISMOS umbrales que edita el formulario de abajo,
  // así que se reutiliza `initial` en vez de volver a consultarlos: la única
  // consulta extra es la de `zone_definitions` (24 filas, tabla de catálogo).
  const supabase = await createClient();
  const disciplines = await getAthleteZones(supabase, {
    cssSwimSPer100m: initial.css_swim_s_per_100m,
    thresholdPaceSPerKm: initial.threshold_pace_s_per_km,
    ftpWatts: initial.ftp_watts,
    bodyWeightKg: extractBodyWeightKg(athlete),
  });

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Activity
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Zonas y umbrales
          </h1>
          <p className="text-sm text-[color:var(--color-fg-subtle)]">
            Tus umbrales traducen las zonas que te prescribe tu entrenador. Sin
            ellos tampoco hay TSS, IF ni curva PMC.
          </p>
        </div>
      </header>

      {/* Sin esqueleto, A PROPÓSITO. `FtpDriftSuggestion` devuelve `null` en el
          caso normal —el FTP modelado no se ha ido más de un ±3% del guardado—,
          así que un hueco reservado se desplomaba al resolverse y empujaba
          hacia arriba todo lo de debajo: 96 px de salto, CLS 0,0735 medido en
          390×844. Reservar sitio para algo que casi nunca llega es además una
          promesa falsa: una caja que late y luego no trae nada. */}
      <Suspense fallback={null}>
        <MaxHrSuggestion />
      </Suspense>

      <Suspense fallback={null}>
        <FtpDriftSuggestion />
      </Suspense>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <PhysiologyForm initial={initial} />
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-[color:var(--color-fg-subtle)]">
        Estos valores los puede ver y editar tu entrenador. Cualquier cambio
        recalcula automáticamente la carga de entrenamiento de tus actividades
        de Strava.
      </p>

      <ZonesTables disciplines={disciplines} />
    </div>
  );
}
