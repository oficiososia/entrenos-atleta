import { Route } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { todayIso } from "@/lib/athlete/agenda";
import { exigenciaPrincipal } from "@/lib/rutas/exigencia";
import type { TipoActividad } from "@/lib/rutas/segmentos";
import { EmptyState } from "@/components/ui/empty-state";

import { BuscadorTramos } from "./buscador-tramos";

export const metadata = { title: "Dónde hacer las series" };

/**
 * «Dónde hacer las series» — el prototipo que va del entreno al terreno.
 *
 * Es la mitad que no tiene nadie. Strava, Komoot y Garmin generan rutas por
 * distancia y desnivel total; ninguno sabe que hoy son 6×3' en Z4 y que por
 * tanto hace falta un llano de ~800 m repetible seis veces. Aquí la sesión del
 * entrenador se convierte en una condición sobre el mapa y se busca quién la
 * cumple.
 *
 * De momento se apoya en los segmentos de Strava, que es un ATAJO para saber
 * si esto le sirve al atleta antes de construir el índice propio sobre OSM.
 */

/** Solo carrera y bici salen a la calle. La natación tiene su propia pantalla. */
const ACTIVIDAD: Partial<Record<string, TipoActividad>> = {
  carrera: "running",
  ciclismo: "riding",
};

export default async function TramosPage() {
  const athlete = await requireAthlete();
  const hoy = todayIso();

  const [asignaciones, supabase] = await Promise.all([
    fetchMyAssignments({ from: hoy, to: hoy }),
    createClient(),
  ]);

  const sesion = asignaciones.find(
    (a) => a.discipline_code != null && ACTIVIDAD[a.discipline_code] != null,
  );

  if (!sesion || !sesion.discipline_code) {
    return (
      <Marco>
        <EmptyState
          icon={<Route className="size-6" aria-hidden />}
          title="Hoy no toca calle"
          description="Esta pantalla busca dónde hacer las series de carrera o de bici. Hoy no tienes ninguna asignada."
        />
      </Marco>
    );
  }

  const { data: fisiologia } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m")
    .eq("athlete_id", athlete.id)
    .maybeSingle();

  const disciplinas = await getAthleteZones(supabase, {
    cssSwimSPer100m: fisiologia?.css_swim_s_per_100m ?? null,
    thresholdPaceSPerKm: fisiologia?.threshold_pace_s_per_km ?? null,
    ftpWatts: fisiologia?.ftp_watts ?? null,
    bodyWeightKg: null,
  });

  /**
   * Solo se pasan zonas de RITMO. Las de ciclismo vienen en W/kg y meterlas
   * aquí calcularía metros absurdos — `exigencia.ts` lo rechaza igualmente,
   * pero es mejor no llegar a pedírselo.
   */
  const zonasDeRitmo =
    sesion.discipline_code === "carrera"
      ? (disciplinas.find((d) => d.disciplineKind === "carrera")?.zones ?? [])
      : [];

  const exigencia = exigenciaPrincipal(sesion.structure, zonasDeRitmo);

  return (
    <Marco>
      {exigencia === null ? (
        <EmptyState
          icon={<Route className="size-6" aria-hidden />}
          title="Esta sesión no pide un tramo concreto"
          description={
            sesion.discipline_code === "ciclismo"
              ? "En bici las series vienen en minutos y tus zonas están en vatios, así que no se pueden traducir a metros todavía."
              : "No hay series en zona alta, o falta tu ritmo de umbral para saber cuántos metros ocupan."
          }
        />
      ) : (
        <BuscadorTramos
          exigencia={exigencia}
          tipo={ACTIVIDAD[sesion.discipline_code]!}
          tituloSesion={sesion.title}
        />
      )}
    </Marco>
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Route className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Dónde hacer las series
          </h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Tramos que aguantan tu sesión de hoy.
          </p>
        </div>
      </header>
      {children}
    </div>
  );
}
