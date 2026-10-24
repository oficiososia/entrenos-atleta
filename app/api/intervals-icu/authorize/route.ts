import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { requireUser } from "@/lib/auth";
import { buildAuthorizeUrl, icuOAuthConfig } from "@/lib/intervals-icu/oauth";

/**
 * GET /api/intervals-icu/authorize
 *
 * Manda al atleta a la pantalla de autorización de intervals.icu. Copia
 * deliberada de `app/api/strava/authorize/route.ts`: mismo `state` en cookie de
 * un solo uso, misma duración, mismo `sameSite: "lax"` (la vuelta es una
 * navegación de arriba desde otro dominio y con `strict` la cookie no viajaría).
 */

export const ICU_STATE_COOKIE = "icu_oauth_state";

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET(request: Request) {
  await requireUser(); // exige sesión del atleta

  const url = new URL(request.url);

  const config = icuOAuthConfig();
  if (!config) {
    // Todavía no hay alta de la app en intervals.icu. No es culpa del atleta:
    // se le devuelve al asistente de integraciones, donde siguen los pasos manuales.
    return NextResponse.redirect(new URL("/integraciones?icu=sin-alta", url.origin));
  }

  const state = randomState();
  const cookieStore = await cookies();
  cookieStore.set(ICU_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutos para completar el flujo
  });

  return NextResponse.redirect(buildAuthorizeUrl({ config, state }));
}
