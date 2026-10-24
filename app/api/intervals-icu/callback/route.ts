import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { requireUser, getCurrentAthlete } from "@/lib/auth";
import {
  exchangeCodeForToken,
  fetchIcuAthleteIdForToken,
  icuOAuthConfig,
} from "@/lib/intervals-icu/oauth";
import { saveIcuConnection } from "@/lib/intervals-icu/rpc";
import { ICU_STATE_COOKIE } from "@/app/api/intervals-icu/authorize/route";

/**
 * GET /api/intervals-icu/callback?code=…&state=…
 *
 * Vuelta de la autorización: cambia el código por un token, averigua de qué
 * cuenta de intervals.icu es y lo guarda a nombre del atleta.
 *
 * Siempre acaba devolviendo a `/integraciones` con el desenlace en la URL — igual que
 * el callback de Strava. Un callback que enseña un JSON de error es un callejón
 * sin salida para quien está usando la app desde el móvil.
 */
export async function GET(request: NextRequest) {
  // El callback exige sesión: el permiso se guarda a nombre de quien está dentro.
  await requireUser();

  const url = new URL(request.url);
  const volver = (params: Record<string, string>) => {
    const destino = new URL("/integraciones", url.origin);
    for (const [k, v] of Object.entries(params)) destino.searchParams.set(k, v);
    return NextResponse.redirect(destino);
  };

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(ICU_STATE_COOKIE)?.value;
  cookieStore.delete(ICU_STATE_COOKIE);

  // Denegar el permiso es una respuesta legítima, no un fallo.
  if (url.searchParams.get("error")) return volver({ icu: "denegado" });

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !expectedState || state !== expectedState) {
    return volver({ icu: "estado-invalido" });
  }

  const config = icuOAuthConfig();
  if (!config) return volver({ icu: "sin-alta" });

  const athlete = await getCurrentAthlete();
  if (!athlete) return volver({ icu: "sin-atleta" });

  const token = await exchangeCodeForToken({ code, config });
  if (!token.ok) {
    console.error("[icu.callback] exchange:", token.message);
    return volver({ icu: "fallo-token" });
  }

  const icuAthleteId = await fetchIcuAthleteIdForToken(token.accessToken);
  if (!icuAthleteId) {
    // Sin id no se puede publicar nada, así que no se guarda un permiso cojo.
    return volver({ icu: "sin-id" });
  }

  const saved = await saveIcuConnection({
    p_athlete_id: athlete.id,
    p_icu_athlete_id: icuAthleteId,
    p_access_token: token.accessToken,
    p_scope: token.scope,
  });
  if (!saved.ok) return volver({ icu: "fallo-guardar" });

  return volver({ icu: "conectado" });
}
