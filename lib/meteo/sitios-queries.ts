import "server-only";

import { cache } from "react";

import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { ordenarSitios, sitioDeFila, type SitioGuardado } from "./sitios";

/**
 * Los sitios del tiempo del atleta que ha entrado, de la tabla
 * `athlete_weather_places` (la ÚNICA fuente; `lib/meteo/sitios.ts`). Una vez
 * por petición (`React.cache`): la cabecera, «Próximos días», la tarjeta, el
 * vigía y `/tiempo` la piden en la misma pantalla.
 *
 * Si la tabla aún no existe (la app desplegada ANTES que la migración
 * 20261101140000: PostgREST responde PGRST205, Postgres 42P01), se lee como
 * «sin sitios» y la app enseña la invitación, sin romperse. Cualquier otro
 * fallo se loguea y también vuelve vacío, marcado `fallo`: quien pinte la
 * gestión de sitios lo dice en vez de enseñar una lista vacía como si lo fuera.
 */
export type LecturaDeSitios = { sitios: SitioGuardado[]; fallo: boolean; sinTabla: boolean };

export const leerMisSitios = cache(async (): Promise<LecturaDeSitios> => {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { sitios: [], fallo: false, sinTabla: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_weather_places")
    .select("id, nombre, lat, lon, es_principal, orden")
    .eq("athlete_id", athleteId);
  if (error) {
    const sinTabla = error.code === "PGRST205" || error.code === "42P01";
    if (sinTabla) console.warn("[meteo.sitios] la tabla aún no existe (falta la migración 20261101140000)");
    else console.error("[meteo.sitios]", error);
    return { sitios: [], fallo: !sinTabla, sinTabla };
  }
  return {
    sitios: ordenarSitios((data ?? []).map(sitioDeFila).filter((s): s is SitioGuardado => s !== null)),
    fallo: false,
    sinTabla: false,
  };
});
