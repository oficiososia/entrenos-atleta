import { Suspense } from "react";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getAthleteZones,
  umbralesEnPantalla,
} from "@/lib/athlete/zones-queries";
import { Page, Prose } from "@/components/layout/layouts";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import {
  PhysiologyForm,
  type PhysiologyInitial,
  type PropuestaPendiente,
} from "./physiology-form";
import { MaxHrSuggestion } from "./max-hr-suggestion";
import { ZonesTables } from "./zones-table";

/**
 * La FC (suya) y el FTP espejo (el del TSS) de `athlete_physiology`.
 * `null` = la consulta FALLÓ (no «no tiene fila», que vuelve con todo a
 * `null`). Pintar el formulario en blanco ante un fallo invita a guardarlo.
 */
async function getPhysiology(athleteId: string): Promise<{
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
} | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr")
    .eq("athlete_id", athleteId)
    .maybeSingle();

  if (error) {
    console.error("[zonas.page] athlete_physiology", error);
    return null;
  }

  return {
    ftp_watts: data?.ftp_watts ?? null,
    threshold_hr: data?.threshold_hr ?? null,
    max_hr: data?.max_hr ?? null,
  };
}

/**
 * Las propuestas de umbral que el atleta tiene pendientes con su entrenador.
 * `null` = no se han podido leer (se dice en la página, no se calla).
 */
async function getPropuestasPendientes(
  athleteId: string,
): Promise<PropuestaPendiente[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_threshold_proposals")
    .select("discipline_id, proposed_pace_seconds, proposed_cycling_decimal, proposed_at")
    .eq("athlete_id", athleteId)
    .eq("status", "pending");
  if (error) {
    console.error("[zonas.page] athlete_threshold_proposals", error);
    return null;
  }
  return (data ?? []).map((r) => ({
    disciplineId: r.discipline_id,
    paceSeconds: r.proposed_pace_seconds,
    cyclingDecimal:
      r.proposed_cycling_decimal != null ? Number(r.proposed_cycling_decimal) : null,
    proposedAt: r.proposed_at,
  }));
}

/**
 * `athletes.body_weight_kg` — solo hace falta para traducir el FTP en vatios
 * a los W/kg con los que planifica el entrenador.
 */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = athlete.body_weight_kg;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? raw
    : null;
}

export default async function ZonasPage() {
  const athlete = await requireAthlete();
  const bodyWeightKg = extractBodyWeightKg(athlete);
  const [physiology, pendientes] = await Promise.all([
    getPhysiology(athlete.id),
    getPropuestasPendientes(athlete.id),
  ]);
  // Las zonas salen del umbral del ENTRENADOR (la misma cascada que ve él);
  // de physiology solo se toma el FTP en vatios del TSS para los vatios de la
  // bici. Ver `lib/athlete/zones-queries.ts`.
  const supabase = await createClient();
  const disciplines = physiology
    ? await getAthleteZones(supabase, athlete.id, {
        ftpWattsEspejo: physiology.ftp_watts,
        bodyWeightKg,
      })
    : null;

  if (!physiology || !disciplines) {
    return (
      <Page>
        <h1 className="mb-6 text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
          Zonas y umbrales
        </h1>
        <LecturaFallida titulo="No hemos podido cargar tus umbrales" />
      </Page>
    );
  }

  const vigente = umbralesEnPantalla(disciplines);
  const initial: PhysiologyInitial = {
    ftp_watts: vigente.ftpWatts,
    threshold_hr: physiology.threshold_hr,
    max_hr: physiology.max_hr,
    threshold_pace_s_per_km: vigente.thresholdPaceSPerKm,
    css_swim_s_per_100m: vigente.cssSwimSPer100m,
  };

  return (
    <Page>
      <header className="mb-6">
        <h1 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
          Zonas y umbrales
        </h1>
        <p className="mt-1.5 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] sm:max-w-[var(--layout-measure-desc)]">
          A cuánto va cada zona que te prescribe tu entrenador.
        </p>
      </header>

      {/* El aviso de pulso máximo, a medida de lectura. Sin esqueleto, a
          propósito: casi siempre resuelve a `null`, y un hueco reservado se
          desplomaba al llegar (CLS 0,0735 medido en 390×844). */}
      <Prose>
        <Suspense fallback={null}>
          <MaxHrSuggestion />
        </Suspense>
      </Prose>

      {/* PRIMERO las zonas: es lo que se viene a mirar («¿a cuánto va mi
          Z4?»). Los umbrales van DEBAJO, como de dónde salen (26-oct-2026:
          antes el formulario ocupaba más de una pantalla de móvil delante). */}
      <ZonesTables disciplines={disciplines} />

      <section className="mt-8" aria-labelledby="tus-umbrales">
        <h2 id="tus-umbrales" className="mb-3 text-[length:var(--fs-6)] font-semibold text-[color:var(--color-fg)]">
          Tus umbrales
        </h2>
        {/* Medida de lectura: cinco cifras cortas no necesitan el lienzo
            entero de un monitor. */}
        <Prose>
          <PhysiologyForm initial={initial} pendientes={pendientes} bodyWeightKg={bodyWeightKg} />
          {/* El tope en `ch` va en el propio texto pequeño: sobre un
              envoltorio de otra letra mentiría (ver la nota de `<Prose>`). */}
          <p className="mt-4 px-1 text-xs text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
            Lo que cambies de FTP, ritmo o CSS le llega a tu entrenador como
            propuesta; si la adopta, tus zonas se recalculan. El pulso es tuyo y
            se guarda al momento.
          </p>
        </Prose>
      </section>
    </Page>
  );
}
