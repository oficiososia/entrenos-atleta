/**
 * ¿Dónde corre la app y está ya instalada? Lógica PURA (recibe lo que el
 * navegador dice; no toca `window`), para poder probarla. La usan
 * `components/pwa/instalar.tsx` (la puerta de instalar y la tarjeta de
 * `/ajustes`) y el script en línea de `app/layout.tsx` repite la misma regla
 * de «instalada» antes de pintar (ver `SCRIPT_SIN_PUERTA` en `./puerta.ts`).
 */

export type Plataforma = "ios" | "android" | "escritorio";

/**
 * Plataforma por user agent. iPadOS desde la 13 se anuncia como «Macintosh»:
 * se distingue de un Mac de verdad porque tiene pantalla táctil.
 */
export function detectarPlataforma(ua: string, maxTouchPoints: number): Plataforma {
  const esIpadOs = /Macintosh/.test(ua) && maxTouchPoints > 1;
  if (/iPad|iPhone|iPod/.test(ua) || esIpadOs) return "ios";
  if (/Android/.test(ua)) return "android";
  return "escritorio";
}

/**
 * ¿Abierta como app instalada? `display-mode: standalone` cubre Android,
 * escritorio e iOS 16.4+; `navigator.standalone` es el propio de Apple para
 * iOS anteriores. Cualquiera de los dos basta.
 */
export function estaInstalada(s: { standalone: boolean; navigatorStandalone?: boolean }): boolean {
  return s.standalone || s.navigatorStandalone === true;
}

/**
 * Rutas donde la puerta de instalar NO se pone: `/privacidad` se abre desde
 * dentro en otra pestaña; `/poner-contrasena` y `/auth` son adonde lleva el
 * correo de la invitación o de la recuperación, que abre el NAVEGADOR (en iOS
 * la app instalada no comparte sus cookies): la contraseña se pone ahí y luego
 * se entra con ella en la app.
 */
const SIN_PUERTA = ["/privacidad", "/poner-contrasena", "/auth"];

export function rutaConPuerta(pathname: string): boolean {
  return !SIN_PUERTA.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}
