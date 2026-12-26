import type { Metadata } from "next";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getAthleteZones,
  leerUmbralesFijadosEl,
  umbralesEnPantalla,
} from "@/lib/athlete/zones-queries";
import { leerNombreDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { COMPARTIDO_DE_AJUSTES, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";
import { Icon } from "@/components/ui/icon";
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

/**
 * El cuadrado rojo de la fila «Zonas y umbrales» de Ajustes, en grande sobre
 * el título: al entrar viaja desde la fila (elemento compartido).
 */
const CABECERA = {
  icono: <Icon name="pulso" size={34} aria-hidden />,
  color: "rojo",
  compartido: COMPARTIDO_DE_AJUSTES.zonas,
} as const;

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
  const [physiology, pendientes, entrenador] = await Promise.all([
    getPhysiology(athlete.id),
    getPropuestasPendientes(athlete.id),
    // Quién los fija, para decirlo por su nombre. Sin nombre, «tu entrenador».
    leerNombreDelEntrenador(athlete.coach_id),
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
            <CabeceraDeAjustes volver titulo="Zonas y umbrales" {...CABECERA} />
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
            descripcion="Con ellos se calculan tus zonas y la carga de cada entreno."
            {...CABECERA}
          />

          <GruposDeAjustes>
            {/* El aviso de pulso máximo. Sin esqueleto ni Suspense: se espera
                con la pantalla (ver `avisoDePulso`). Un hueco reservado se
                desplomaba al llegar (CLS 0,0735 en 390×844) y, en su Suspense,
                el aviso empujaba todo al llegar (CLS 0,15 a 375). */}
            {await avisoDePulso}

            {/* El orden de la maqueta (23-dic-2026): primero los umbrales, que
                ahora son cinco filas de una línea (antes eran cinco cajas y
                ocupaban más de una pantalla, por eso iban debajo), y después
                las zonas que salen de ellos. */}
            <PhysiologyForm
              initial={initial}
              pendientes={pendientes}
              bodyWeightKg={bodyWeightKg}
              entrenador={entrenador}
            />

            <ZonesTables disciplines={disciplines} fijadoEl={fijadoEl} />
          </GruposDeAjustes>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Zonas" };
