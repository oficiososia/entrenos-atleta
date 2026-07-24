import { after, NextResponse, type NextRequest } from "next/server";

import {
  handleStravaEvent,
  type StravaWebhookEvent,
} from "@/lib/strava/webhook";

/**
 * El trabajo diferido de `after()` corre dentro del maxDuration de la ruta, no
 * del tiempo de respuesta. Sincronizar una actividad son 3 llamadas a Strava
 * (detail + zones + streams); 30s es holgado para eso y está por debajo del
 * tope de cualquier plan, así que el `after` nunca se corta a medias.
 */
export const maxDuration = 30;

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

/** Contexto del evento para los logs (sin datos del atleta). */
function eventContext(event: StravaWebhookEvent) {
  return {
    aspect_type: event?.aspect_type,
    object_type: event?.object_type,
    object_id: event?.object_id,
    owner_id: event?.owner_id,
    subscription_id: event?.subscription_id,
  };
}

/**
 * POST /api/strava/webhook
 * Strava manda eventos aquí. Hay que responder 200 en ≤2s.
 *
 * Antes procesábamos el evento y respondíamos AL FINAL. Eso era una bomba: en
 * `create|update` el handler hace refresh de token + detail + zones + streams,
 * varias llamadas de red que se pasan de 2s con facilidad. Y si nos pasamos,
 * Strava reintenta (hasta 3 veces) → nos llega el MISMO evento varias veces →
 * repetimos todas esas llamadas → nos comemos el rate limit (200/15min), que a
 * su vez hace el procesado más lento y más propenso a fallar. Círculo vicioso.
 *
 * Ahora: parseamos el cuerpo (barato), programamos el trabajo con `after()` —
 * estable desde Next 15.1, corre tras enviar la respuesta usando `waitUntil`—
 * y devolvemos 200 de inmediato. El procesado ya no está en el camino crítico
 * de la respuesta, así que el reintento deja de dispararse por lentitud.
 */
export async function POST(request: NextRequest) {
  let event: StravaWebhookEvent;
  try {
    event = (await request.json()) as StravaWebhookEvent;
  } catch {
    // No es un fallo de procesado sino un cuerpo que no es nuestro contrato.
    // Devolvemos 400: reintentarlo no arreglaría nada y no gasta rate limit.
    return NextResponse.json({ ok: false, error: "bad json" }, { status: 400 });
  }

  // El resultado del procesado NO puede cambiar el status: un 5xx haría que
  // Strava reintentase y, a la larga, desactivase la suscripción. Los errores
  // se registran con el contexto del evento para poder rastrearlos.
  const runEvent = async () => {
    try {
      await handleStravaEvent(event);
    } catch (e) {
      console.error("[strava.webhook] handleStravaEvent falló", {
        ...eventContext(event),
        error: e instanceof Error ? e.message : String(e),
      });
    }
  };

  try {
    after(runEvent);
  } catch (e) {
    // `after()` lanza en el acto si el entorno no expone `waitUntil`. En ese
    // caso NO perdemos el evento: lo procesamos en línea (comportamiento
    // anterior) y aceptamos el riesgo de pasarnos de 2s, que es mucho menos
    // malo que descartarlo.
    console.error("[strava.webhook] after() no disponible, proceso en línea", {
      ...eventContext(event),
      error: e instanceof Error ? e.message : String(e),
    });
    await runEvent();
    return NextResponse.json({ ok: true, deferred: false });
  }

  return NextResponse.json({ ok: true, deferred: true });
}
