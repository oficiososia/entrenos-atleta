/**
 * Helpers de NAVEGADOR para avisos push + service worker.
 *
 * Todo lo que toca `navigator` / `window` / `Notification` vive aquí. Ningún
 * módulo de servidor importa este fichero: solo lo consumen componentes
 * cliente y `components/pwa/actualizador.tsx`. Las funciones leen APIs del navegador
 * DENTRO del cuerpo (nunca en el top-level del módulo), así que importarlo en
 * SSR es inocuo.
 *
 * Este módulo es además la ÚNICA fuente del gate de producción del service
 * worker: tanto el registro automático (actualizador) como el alta de avisos
 * pasan por `ensureServiceWorkerRegistration()`.
 */

import {
  getVapidPublicKey,
  urlBase64ToUint8Array,
} from "./subscription";

/** Ubicación canónica del service worker (la sirve `app/sw.js/route.ts`). */
const SW_URL = "/sw.js";
const SW_SCOPE = "/";

/* -------------------------------------------------------------------------- */
/* Service worker — registro con gate de producción (fuente única)            */
/* -------------------------------------------------------------------------- */

/**
 * ¿Podemos registrar el service worker en este entorno? Solo en producción y
 * con soporte del navegador. En desarrollo devolvemos `false` a propósito: un
 * SW activo en `next dev` cachea assets y rompe el HMR.
 */
export function canUseServiceWorker(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    process.env.NODE_ENV === "production"
  );
}

/**
 * Registra el SW (idempotente) y devuelve su `registration`, o `null` si el
 * entorno no lo admite / estamos en desarrollo. Reutiliza el registro
 * existente si ya lo hay, así que es seguro llamarla varias veces.
 */
export async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!canUseServiceWorker()) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration(SW_SCOPE);
    if (existing) return existing;
    return await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" });
  } catch (err) {
    console.warn("[sw] register failed", err);
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Soporte de push / estado de permiso                                        */
/* -------------------------------------------------------------------------- */

export type PushSupport =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "no-window"
        | "no-serviceworker"
        | "no-pushmanager"
        | "no-notification"
        | "insecure-context";
    };

/**
 * Detecta si el NAVEGADOR admite Web Push (con independencia de si la feature
 * está configurada — eso lo decide `isVapidConfigured()` aparte). En localhost
 * de desarrollo esto puede devolver `ok: true` aunque luego el SW esté gateado:
 * el alta degrada con un mensaje claro, no revienta.
 */
export function detectPushSupport(): PushSupport {
  if (typeof window === "undefined") return { ok: false, reason: "no-window" };
  if (!("serviceWorker" in navigator)) {
    return { ok: false, reason: "no-serviceworker" };
  }
  if (!("PushManager" in window)) return { ok: false, reason: "no-pushmanager" };
  if (!("Notification" in window)) {
    return { ok: false, reason: "no-notification" };
  }
  // Web Push exige contexto seguro (https, o localhost que ya cuenta como seguro).
  if (!window.isSecureContext) return { ok: false, reason: "insecure-context" };
  return { ok: true };
}

/** Estado actual del permiso de notificaciones, o `null` si no hay API. */
export function getNotificationPermission(): NotificationPermission | null {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  return Notification.permission;
}

/** Pide permiso de notificaciones (forma estándar basada en promesa). */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  return Notification.requestPermission();
}

/* -------------------------------------------------------------------------- */
/* Alta / baja de la suscripción push                                         */
/* -------------------------------------------------------------------------- */

export type PushErrorCode =
  | "not-configured"
  | "sw-unavailable"
  | "subscribe-failed";

/** Error tipado para que el componente mapee el fallo a un estado legible. */
export class PushError extends Error {
  readonly code: PushErrorCode;

  constructor(code: PushErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "PushError";
    this.code = code;
  }
}

/**
 * Suscripción push existente en este dispositivo, o `null`. Usa
 * `getRegistration()` (no `ready`) para NO colgarse en desarrollo, donde no hay
 * SW registrado.
 */
export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  const registration = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

/**
 * Da de alta (o reutiliza) la suscripción push del dispositivo con la clave
 * VAPID pública. Idempotente: si ya existe una suscripción la devuelve tal cual.
 *
 * Lanza `PushError` con un código legible en cada modo de fallo — nunca deja
 * escapar un error opaco:
 *   - `not-configured`: falta `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
 *   - `sw-unavailable`: no hay SW activo (típico en `next dev`).
 *   - `subscribe-failed`: el push service rechazó la suscripción.
 */
export async function subscribeToPush(): Promise<PushSubscription> {
  const key = getVapidPublicKey();
  if (!key) {
    throw new PushError(
      "not-configured",
      "No hay clave VAPID pública configurada (NEXT_PUBLIC_VAPID_PUBLIC_KEY).",
    );
  }

  const registration = await ensureServiceWorkerRegistration();
  if (!registration) {
    throw new PushError(
      "sw-unavailable",
      "El service worker no está activo. En desarrollo los avisos push solo funcionan en un build de producción (npm run build && npm start).",
    );
  }

  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;

  try {
    return await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
  } catch (err) {
    throw new PushError(
      "subscribe-failed",
      "El navegador no pudo completar la suscripción a los avisos.",
      { cause: err },
    );
  }
}

/**
 * Cancela la suscripción push en el navegador. Devuelve el `endpoint` que se
 * dio de baja (para que la server action borre esa fila), o `null` si no había
 * ninguna suscripción activa.
 */
export async function unsubscribeFromPush(): Promise<string | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  const registration = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return null;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  return endpoint;
}
