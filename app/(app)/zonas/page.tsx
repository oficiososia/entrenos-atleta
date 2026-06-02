import { Suspense } from "react";
import { Activity } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";

import { PhysiologyForm, type PhysiologyInitial } from "./physiology-form";
import { FtpDriftSuggestion } from "./ftp-drift-suggestion";

export const dynamic = "force-dynamic";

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

export default async function ZonasPage() {
  const athlete = await requireAthlete();
  const initial = await getPhysiology(athlete.id);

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
            Sin estos valores no podemos calcular TSS, IF ni la curva PMC.
          </p>
        </div>
      </header>

      <Suspense fallback={<FtpDriftSkeleton />}>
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
    </div>
  );
}

/** Skeleton mientras carga el modelo PDC (MMP 90d → puede tardar ~200-500ms). */
function FtpDriftSkeleton() {
  return (
    <div
      className="mb-4 h-20 animate-pulse rounded-lg bg-[color:var(--color-surface-2)]"
      aria-hidden
    />
  );
}
