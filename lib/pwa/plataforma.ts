/**
 * ¿Dónde corre la app, está ya instalada y qué hace el botón «Descargar app»?
 * Lógica PURA (recibe lo que el navegador dice; no toca `window`), para poder
 * probarla. La usa `components/pwa/descargar-app.tsx`, el único botón de
 * instalar (en «Hoy» y en `/ajustes`).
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
 * En qué punto está la instalación en ESTA pestaña. `desconocido` es el
 * servidor y el primer pintado (aún no se ha preguntado al navegador);
 * `recien-instalada`, la pestaña que acaba de instalar, que sigue en el
 * navegador.
 */
export type EstadoInstalacion = "desconocido" | "instalada" | "recien-instalada" | "sin-instalar";

/**
 * Qué hace el botón:
 *  · `aviso`: el navegador ofrece instalar (`beforeinstallprompt`: Chrome/Edge
 *    en Android y escritorio) → un toque abre su instalación.
 *  · `pasos-ios`: iPhone/iPad no tienen forma programática → hoja con
 *    Compartir → Añadir a pantalla de inicio.
 *  · `pasos-android`: Android sin el aviso (otro navegador, o el aviso ya
 *    gastado) → hoja con el menú ⋮ → Instalar aplicación.
 *  · `nada`: instalada (o recién instalada), aún sin saber, o un escritorio
 *    sin aviso (Firefox, Safari de Mac): no hay botón.
 */
export type QueHaceDescargar = "aviso" | "pasos-ios" | "pasos-android" | "nada";

export function queHaceDescargar(s: {
  estado: EstadoInstalacion;
  plataforma: Plataforma | null;
  puedeInstalar: boolean;
}): QueHaceDescargar {
  if (s.estado !== "sin-instalar") return "nada";
  if (s.puedeInstalar) return "aviso";
  if (s.plataforma === "ios") return "pasos-ios";
  if (s.plataforma === "android") return "pasos-android";
  return "nada";
}
