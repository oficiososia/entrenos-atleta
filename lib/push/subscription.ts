/**
 * Núcleo ISOMÓRFICO de avisos push (Web Push / VAPID).
 *
 * Solo lógica pura + tipos: NADA de `navigator`, `window` ni Supabase aquí.
 * Por eso lo pueden importar los tres lados sin arrastrar dependencias:
 *   - el componente cliente (`components/notifications/…`)
 *   - los helpers de navegador (`lib/push/browser.ts`)
 *   - la server action (`lib/push/actions.ts`, `"use server"`)
 *
 * El ENVÍO real de notificaciones (cron + `web-push` + `VAPID_PRIVATE_KEY`) es
 * el paso diferido — ver `docs/specs/app-atleta/m5-push/README.md`.
 */

/** Suscripción serializada tal cual se persiste / viaja a la server action. */
export interface PushSubscriptionPayload {
  /** URL del endpoint del push service del navegador (único por dispositivo). */
  endpoint: string;
  /** Clave pública P-256 del cliente (base64url) — cifra el payload. */
  p256dh: string;
  /** Secreto de autenticación del cliente (base64url). */
  auth: string;
}

/**
 * Clave pública VAPID expuesta al cliente. Se lee de
 * `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (acceso DIRECTO a la propiedad para que Next
 * la inline en el bundle del navegador; un acceso dinámico no se inlinearía).
 *
 * Devuelve `null` mientras la env no esté puesta — la UI degrada a "Avisos no
 * disponibles todavía" en vez de intentar suscribir y reventar.
 */
export function getVapidPublicKey(): string | null {
  const raw = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** `true` si hay clave VAPID pública configurada (feature encendible). */
export function isVapidConfigured(): boolean {
  return getVapidPublicKey() !== null;
}

/**
 * Convierte la clave VAPID pública (base64url, sin padding) al `Uint8Array`
 * que exige `pushManager.subscribe({ applicationServerKey })`.
 *
 * Función pura y testeable en Node (`atob` es global en Node 18+): re-añade el
 * padding `=` y deshace la sustitución url-safe (`-`→`+`, `_`→`/`) antes de
 * decodificar.
 */
export function urlBase64ToUint8Array(
  base64String: string,
): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  // Respaldo explícito en un ArrayBuffer (no SharedArrayBuffer) para que el
  // resultado encaje en `BufferSource` de `applicationServerKey` sin cast.
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Aplana una `PushSubscription` del navegador al `PushSubscriptionPayload` que
 * guardamos. Usa `toJSON()` (estándar): sus `keys.p256dh` / `keys.auth` ya
 * vienen en base64url, así que no hace falta tocar `ArrayBuffer` a mano.
 *
 * Devuelve `null` si al endpoint o a las claves les falta algo (defensivo:
 * algún push service raro podría no rellenarlas) — el llamador lo trata como
 * fallo suave, nunca lanza.
 */
export function serializePushSubscription(
  subscription: PushSubscription,
): PushSubscriptionPayload | null {
  const json = subscription.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) return null;
  return { endpoint, p256dh, auth };
}
