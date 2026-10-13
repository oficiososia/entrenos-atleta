import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";

import { getCurrentAthlete, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { stravaFetch } from "@/lib/strava/client";
import {
  fetchAndStoreActivityDetail,
  fetchAndStoreAthleteMeta,
} from "@/lib/strava/detail";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";
import { enlazarGemelasPendientes } from "@/lib/intervals-icu/store";
import type { ClienteActividades } from "@/lib/actividades/leer";
import { capturarClimaDeActividad } from "@/lib/strava/weather-capture";
import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";
import { calcularWbgt } from "@/lib/meteo/wbgt";

interface StravaSummaryActivity {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date: string;
  start_date_local: string;
  distance: number | null;
  moving_time: number | null;
  elapsed_time: number | null;
  total_elevation_gain: number | null;
  average_speed: number | null;
  max_speed?: number | null;
  average_cadence?: number | null;
  average_heartrate?: number | null;
  max_heartrate?: number | null;
  average_watts?: number | null;
  weighted_average_watts?: number | null;
  max_watts?: number | null;
  kilojoules?: number | null;
  calories?: number | null;
  has_heartrate?: boolean | null;
  trainer?: boolean | null;
  commute?: boolean | null;
  device_watts?: boolean | null;
  pool_length?: number | null;
  average_swim_cadence?: number | null;
}

export async function POST(request: NextRequest) {
  await requireUser();

  let activities: StravaSummaryActivity[];
  try {
    activities = await stravaFetch<StravaSummaryActivity[]>(
      "/athlete/activities?per_page=50",
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[strava.sync] fetch:", msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }

  const supabase = await createClient();
  let inserted = 0;
  let failed = 0;

  // Pairing: the AFTER INSERT/UPDATE trigger `strava_activities_auto_match`
  // fires on every upsert below and populates `matched_assignment_id` via
  // `auto_match_activity_to_assignment(activity_id)` — no explicit pairing
  // pass is needed here. Activities flagged `manual_pair=true` are preserved.
  for (const a of activities) {
    const { error } = await supabase.rpc("strava_upsert_activity", {
      p_id: a.id,
      p_start_date: a.start_date,
      p_start_date_local: a.start_date_local,
      p_name: a.name,
      p_sport_type: a.sport_type,
      p_distance_m: a.distance,
      p_moving_time_s: a.moving_time,
      p_elapsed_time_s: a.elapsed_time,
      p_total_elevation_gain: a.total_elevation_gain,
      p_average_speed_ms: a.average_speed,
      p_average_heartrate: a.average_heartrate ?? null,
      p_max_heartrate: a.max_heartrate ?? null,
      p_average_watts: a.average_watts ?? null,
      p_weighted_average_watts: a.weighted_average_watts ?? null,
      p_max_watts: a.max_watts ?? null,
      p_kilojoules: a.kilojoules ?? null,
      p_calories: a.calories ?? null,
      p_has_heartrate: a.has_heartrate ?? false,
      p_trainer: a.trainer ?? false,
      p_commute: a.commute ?? false,
      p_max_speed: a.max_speed ?? null,
      p_average_cadence: a.average_cadence ?? null,
      p_pool_length: a.pool_length ?? null,
      p_average_swim_cadence: a.average_swim_cadence ?? null,
      p_device_watts: a.device_watts ?? null,
    });
    if (error) {
      console.error("[strava.sync] upsert", a.id, error);
      failed++;
    } else {
      inserted++;
    }
  }

  const metaResult = await fetchAndStoreAthleteMeta();
  if (!metaResult.ok) console.warn("[strava.sync] meta:", metaResult.error);

  const top = activities.slice(0, 8);
  let detailOk = 0;
  let detailFail = 0;
  for (const a of top) {
    const r = await fetchAndStoreActivityDetail(a.id);
    if (r.ok) detailOk++;
    else {
      detailFail++;
      console.warn("[strava.sync] detail", a.id, r.error);
    }
  }

  // Clima de las actividades cuyo detalle se acaba de traer.
  //
  // VA AQUÍ Y NO EN EL BUCLE DEL UPSERT por un motivo concreto: la coordenada
  // sale de `map_polyline`, y esa columna la escribe `fetchAndStoreActivityDetail`
  // (ver `lib/strava/detail.ts`), no el upsert masivo. Antes de este punto la
  // polilínea todavía no existe y la captura no tendría dónde mirar.
  //
  // Queda además acotado solo: son las mismas `top` 8 actividades del detalle,
  // así que como mucho 8 consultas meteorológicas por sincronización — muy
  // dentro del plan gratuito. Y la idempotencia de `capturarClimaDeActividad`
  // hace que las que ya tengan clima no vuelvan a pedirlo nunca.
  //
  // NUNCA puede tumbar el sync: la función no lanza, y aun así va envuelta.
  let climaCapturado = 0;
  try {
    const athleteParaClima = await getCurrentAthlete();
    if (athleteParaClima && top.length > 0) {
      const { data: filas, error } = await supabase
        .from("strava_activities")
        .select("id, map_polyline, start_date_local, weather")
        .eq("athlete_id", athleteParaClima.id)
        .in(
          "id",
          top.map((a) => a.id),
        );

      if (error) {
        // «La consulta falló» no es «no hay actividades»: se dice. Y si lo que
        // falta es la columna, se dice ESO en vez de dejar un error que parece
        // un bug — la migración se entrega sin aplicar a propósito.
        const faltaColumna = /column .*weather.* does not exist/i.test(
          error.message,
        );
        console.warn(
          faltaColumna
            ? "[strava.sync] clima: la columna `weather` todavía no existe. Falta aplicar " +
                "supabase/migrations/20260815120000_strava_activities_weather.sql. " +
                "El sync sigue funcionando; solo no se guarda el tiempo."
            : `[strava.sync] clima, releyendo actividades: ${error.message}`,
        );
      } else {
        for (const f of (filas ?? []) as Array<{
          id: number;
          map_polyline: string | null;
          start_date_local: string | null;
          weather: unknown;
        }>) {
          if (!f.start_date_local) continue;
          const r = await capturarClimaDeActividad(
            supabase,
            {
              id: f.id,
              athleteId: athleteParaClima.id,
              mapPolyline: f.map_polyline,
              startDateLocal: f.start_date_local,
              weatherActual: f.weather,
            },
            { obtenerCondicionEn, calcularWbgt },
          );
          if (r.estado === "capturado") climaCapturado++;
        }
      }
    }
  } catch (e) {
    console.warn("[strava.sync] clima:", e);
  }

  // Recalcula TSS/IF para las actividades del atleta actual que no lo tengan.
  // No es bloqueante: si falla no rompe el sync.
  let tssUpdated = 0;
  let tssUnscored = 0;
  let gemelasEnlazadas = 0;
  try {
    const athlete = await getCurrentAthlete();
    if (athlete) {
      // Si alguna de estas sesiones llegó ANTES por intervals.icu (el reloj
      // sube a los dos sitios), se enlazan ahora: la sesión es una, y la base
      // le pasa la asignación a la de Strava (20261013100100). La detección es
      // la única, la de lib/actividades/fusion.ts.
      const fechas = activities.map((x) => x.start_date_local.slice(0, 10)).sort();
      if (fechas.length > 0) {
        gemelasEnlazadas = await enlazarGemelasPendientes(supabase as ClienteActividades, {
          athleteId: athlete.id,
          oldest: fechas[0],
          newest: fechas[fechas.length - 1],
        });
      }
      const r = await backfillTssForAthlete(supabase, athlete.id);
      tssUpdated = r.updated;
      tssUnscored = r.unscored;
      // Invalida el cache del feed Strava de este atleta: tras el upsert
      // masivo + backfill, las cached queries (`getActivitiesForAthlete`,
      // `getAthleteStatsForAthlete`) deben revalidar.
      revalidateTag(stravaAthleteTag(athlete.id), "max");
    }
  } catch (e) {
    console.warn("[strava.sync] tss backfill:", e);
  }

  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (wantsJson) {
    return NextResponse.json({
      ok: true,
      inserted,
      failed,
      details_ok: detailOk,
      details_failed: detailFail,
      tss_updated: tssUpdated,
      tss_unscored: tssUnscored,
      clima_capturado: climaCapturado,
      gemelas_intervals_enlazadas: gemelasEnlazadas,
    });
  }
  return NextResponse.redirect(
    new URL(`/strava?synced=${inserted}`, request.url),
  );
}
