import type { Metadata } from "next";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getAthleteZones,
  leerUmbralesFijadosEl,
  umbralesEnPantalla,
} from "@/lib/athlete/zones-queries";
import { Page, Prose } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { CLASE_SECCION } from "@/components/cuenta/lista-de-ajustes";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import {
  PhysiologyForm,
  type PhysiologyInitial,
  type PropuestaPendiente,
} from "./physiology-form";
import { MaxHrSuggestion } from "./max-hr-suggestion";
import { ZonesTables } from "./zones-table";
import { Pantalla } from "@/components/layout/transiciones";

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
  // El aviso de pulso máximo arranca YA, a la vez que todo lo demás, y se
  // espera con la pantalla (transiciones, 23-dic-2026). En su `<Suspense>`
  // llegaba ~30 ms después que las zonas y, cuando había aviso, empujaba
  // la pantalla entera hacia abajo (CLS 0,15 medido a 375 px). Son dos
  // lecturas pequeñas que van en paralelo: no alargan la espera.
  // Un fallo suyo no tumba Zonas: sin aviso, como cuando no hay nada que decir.
  const avisoDePulso = MaxHrSuggestion().catch(() => null);
  const [physiology, pendientes] = await Promise.all([
    getPhysiology(athlete.id),
    getPropuestasPendientes(athlete.id),
  ]);
  // Las zonas salen del umbral del ENTRENADOR (la misma cascada que ve él);
  // de physiology solo se toma el FTP en vatios del TSS para los vatios de la
  // bici. Ver `lib/athlete/zones-queries.ts`.
  const supabase = await createClient();
  // La fecha de cada umbral va aparte y nunca tumba la pantalla: sin la
  // columna (migración sin aplicar) vuelve vacía y no se enseña.
  const [disciplines, fijadoEl] = await Promise.all([
    physiology
      ? getAthleteZones(supabase, athlete.id, {
          ftpWattsEspejo: physiology.ftp_watts,
          bodyWeightKg,
        })
      : Promise.resolve(null),
    leerUmbralesFijadosEl(supabase, athlete.id),
  ]);

  if (!physiology || !disciplines) {
    return (
      <Pantalla>
        <Cielo alto="corto">
          <Page>
            <CabeceraDeAjustes volver titulo="Zonas y umbrales" />
            <LecturaFallida titulo="No hemos podido cargar tus umbrales" />
          </Page>
        </Cielo>
      </Pantalla>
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
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Zonas y umbrales"
            descripcion="A cuánto va cada zona que te prescribe tu entrenador."
            extra={
              // Estilo iPhone (20-dic-2026): la pastilla del canvas «Zonas y
              // umbrales». Solo dice de quién son; los cambios siguen abajo.
              // Translúcida sobre la cabecera de marca desde el 21-dic.
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--cabecera-boton)] px-3 py-1 text-[length:var(--fs-2)] font-semibold text-white">
                <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                Los fija tu entrenador
              </span>
            }
          />

          {/* El aviso de pulso máximo, a medida de lectura. Sin esqueleto ni
              Suspense: se espera con la pantalla (ver `avisoDePulso`). Un hueco
              reservado se desplomaba al llegar (CLS 0,0735 en 390×844) y, en su
              Suspense, el aviso empujaba todo al llegar (CLS 0,15 a 375). */}
          <Prose>{await avisoDePulso}</Prose>

          {/* PRIMERO las zonas: es lo que se viene a mirar («¿a cuánto va mi
              Z4?»). Los umbrales van DEBAJO, como de dónde salen (26-oct-2026:
              antes el formulario ocupaba más de una pantalla de móvil delante). */}
          <ZonesTables disciplines={disciplines} fijadoEl={fijadoEl} />

          <section className="mt-8" aria-labelledby="tus-umbrales">
            <h2 id="tus-umbrales" className={CLASE_SECCION}>
              Tus umbrales
            </h2>
            {/* Medida de lectura: cinco cifras cortas no necesitan el lienzo
                entero de un monitor. */}
            <Prose>
              <PhysiologyForm initial={initial} pendientes={pendientes} bodyWeightKg={bodyWeightKg} />
              <p className="mt-4 px-1 text-[length:var(--fs-2)] text-[color:var(--color-fg-subtle)]">
                Tu entrenador revisa los cambios de FTP, ritmo y CSS.
              </p>
            </Prose>
          </section>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Zonas" };
