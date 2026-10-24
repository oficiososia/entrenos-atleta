import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { requireUser } from "@/lib/auth";
import { buildAuthorizeUrl } from "@/lib/strava/oauth";
import { destinoVueltaStrava } from "@/lib/integraciones/pasos";

const STATE_COOKIE = "strava_oauth_state";
/** A dónde vuelve el callback (`/strava` o `/integraciones`). Lista cerrada. */
export const STRAVA_VUELTA_COOKIE = "strava_oauth_vuelta";

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET(request: NextRequest) {
  await requireUser(); // exige sesion del atleta

  const state = randomState();
  const cookieStore = await cookies();
  const opciones = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutos para completar el flujo
  };
  cookieStore.set(STATE_COOKIE, state, opciones);
  // El asistente de /integraciones pide volver a él para seguir en el paso
  // siguiente; sin `?volver=` todo sigue como siempre (a /strava).
  cookieStore.set(
    STRAVA_VUELTA_COOKIE,
    destinoVueltaStrava(request.nextUrl.searchParams.get("volver")),
    opciones,
  );

  return NextResponse.redirect(buildAuthorizeUrl(state));
}
