import { NextResponse, type NextRequest } from "next/server";

import {
  handleStravaEvent,
  type StravaWebhookEvent,
} from "@/lib/strava/webhook";

/**
 * GET /api/strava/webhook
 * Strava verifica la suscripción haciendo GET con hub.challenge. Si nuestro
 * STRAVA_WEBHOOK_VERIFY_TOKEN coincide, devolvemos el challenge.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.STRAVA_WEBHOOK_VERIFY_TOKEN;

  if (
    mode === "subscribe" &&
    challenge &&
    expected &&
    token === expected
  ) {
    return NextResponse.json({ "hub.challenge": challenge });
  }
  console.warn("[strava.webhook] verify failed", { mode, hasToken: !!token });
  return NextResponse.json({ error: "verification failed" }, { status: 403 });
}

/**
 * POST /api/strava/webhook
 * Strava manda eventos aquí. Hay que responder 200 en ≤2s.
 * Hacemos el trabajo síncrono (typical ~1s) y respondemos al final.
 */
export async function POST(request: NextRequest) {
  let event: StravaWebhookEvent;
  try {
    event = (await request.json()) as StravaWebhookEvent;
  } catch {
    return NextResponse.json({ ok: false, error: "bad json" }, { status: 400 });
  }

  try {
    await handleStravaEvent(event);
  } catch (e) {
    // Strava exige un 200 rápido; si respondemos 5xx reintenta y acaba
    // desactivando la suscripción. Por eso NO propagamos el error como status
    // de error. Pero tampoco lo enterramos: lo registramos con el contexto del
    // evento (aspect/object/owner/subscription) para poder rastrear el fallo, y
    // marcamos `processed: false` en el cuerpo para distinguirlo de un éxito.
    console.error("[strava.webhook] handleStravaEvent falló", {
      aspect_type: event?.aspect_type,
      object_type: event?.object_type,
      object_id: event?.object_id,
      owner_id: event?.owner_id,
      subscription_id: event?.subscription_id,
      error: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ ok: true, processed: false }, { status: 200 });
  }

  return NextResponse.json({ ok: true, processed: true });
}
