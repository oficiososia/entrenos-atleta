import "server-only";

/**
 * emisor.ts — el EMISOR Web Push de Nexo: manda UN aviso a unos dispositivos
 * con `web-push` y las claves VAPID del entorno. Hasta el 1-nov-2026 Nexo solo
 * SUSCRIBÍA (`lib/push/actions.ts`) y quien enviaba era la app del entrenador
 * (`entrenos-online/lib/push/chat-push.ts`, del que sale este patrón); la
 * sección social del grupo necesita avisar desde aquí (aplausos, comentarios).
 *
 * Reglas que no se rompen:
 *  - NUNCA lanza: lo que avisa ya está guardado cuando esto corre.
 *  - Sin claves VAPID (`config.ts`) no envía y no rompe nada: un aviso en el
 *    log UNA vez por proceso, y `web-push` ni se importa.
 *  - El reparto (404/410 = suscripción caducada → `soltar`; otro fallo → log
 *    y seguir) es `send-core.ts`, idéntico al del entrenador.
 *  - SIN clave de servicio: quien llama pasa `soltar`, que borra con una RPC
 *    SECURITY DEFINER que valida en SQL a quién puede tocar.
 *
 * Quién lo llama: `lib/grupo-social/avisos.ts`.
 */

import { readVapidConfig, type VapidConfig } from "@/lib/push/config";
import { PUSH_TTL_SECONDS, type ChatPushPayload } from "@/lib/push/payload";
import { sendToTargets, type PushTarget, type SendSummary } from "@/lib/push/send-core";

let avisadoSinClaves = false;

/** Avisa UNA vez por proceso de que no hay claves: un log por aplauso sería ruido. */
export function avisarSinClavesUnaVez(): void {
  if (avisadoSinClaves) return;
  avisadoSinClaves = true;
  console.warn(
    "[push] Sin claves VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT): Nexo no enviará avisos del grupo.",
  );
}

/** ¿La fila es una suscripción utilizable? (lo que devuelve la base se valida antes de usarlo) */
export function esDestinoPush(fila: unknown): fila is PushTarget {
  const r = fila as Partial<PushTarget> | null;
  return (
    !!r &&
    typeof r.athlete_id === "string" &&
    typeof r.endpoint === "string" &&
    typeof r.p256dh === "string" &&
    typeof r.auth === "string"
  );
}

/** Manda el aviso a esos dispositivos. Devuelve el resumen, o `null` si no se envió nada. */
export async function enviarAviso(
  destinos: readonly PushTarget[],
  payload: ChatPushPayload,
  soltar: (endpoint: string) => Promise<unknown>,
  config: VapidConfig | null = readVapidConfig(),
): Promise<SendSummary | null> {
  try {
    if (!config) {
      avisarSinClavesUnaVez();
      return null;
    }
    if (destinos.length === 0) return null;

    // `web-push` se carga aquí y no arriba: sin claves ni siquiera se importa.
    const mod = await import("web-push");
    const webpush = (mod as unknown as { default?: typeof mod }).default ?? mod;
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);

    return await sendToTargets(destinos, payload, {
      send: (d, p) =>
        webpush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify(p),
          { TTL: PUSH_TTL_SECONDS, urgency: "normal", timeout: 10_000 },
        ),
      drop: soltar,
    });
  } catch (error) {
    console.error("[push] envío de un aviso", error);
    return null;
  }
}
