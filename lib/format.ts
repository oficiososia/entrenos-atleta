/**
 * ESPEJO PARCIAL de `entrenos-online/lib/format.ts` (repo del ENTRENADOR).
 *
 * Aquí viven SOLO los dos formateadores de los que depende `lib/zones.ts`
 * (`formatPace` y `formatCyclingPower`), copiados TAL CUAL — mismo nombre,
 * misma firma, mismo comportamiento y misma ruta de import (`@/lib/format`).
 * Ese es el motivo de que exista este fichero: permite que `lib/zones.ts` sea
 * un espejo LITERAL del del entrenador, sin adaptar una sola línea.
 *
 * NO se "mejoran" aquí. Si el entrenador los cambia, se vuelven a copiar. Si
 * hace falta un formateador nuevo que no está en su fichero, va en otro sitio.
 *
 * ---------------------------------------------------------------------------
 * OJO — HAY DOS `formatPace` EN ESTE REPO Y NO SON LA MISMA FUNCIÓN:
 *
 *   · ESTE (`@/lib/format`)         formatPace(seconds, "100m" | "km")
 *     Entra RITMO en SEGUNDOS por unidad.  formatPace(67, "100m") → "1:07 /100m"
 *
 *   · `@/lib/strava/format`         formatPace(speed_ms)
 *     Entra VELOCIDAD en m/s y siempre asume /km.  formatPace(4.1) → "4:04/km"
 *
 * Confundirlos NO revienta: devuelven una cadena con pinta de ritmo y el
 * número mal. Comprueba siempre de qué módulo viene el import.
 * ---------------------------------------------------------------------------
 */

/**
 * Formatea un pace en segundos como `mm:ss /unidad`.
 *   formatPace(120, "100m") → "2:00 /100m"
 *   formatPace(360, "km")   → "6:00 /km"
 */
export function formatPace(
  seconds: number | null | undefined,
  unit: "100m" | "km",
): string {
  if (seconds == null || Number.isNaN(seconds) || seconds <= 0) return "—";
  const s = Math.round(seconds);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, "0")} /${unit}`;
}

/**
 * Ciclismo: W/kg sostenibles en una zona (Z4 = umbral funcional / FTP,
 * Z6 = VO2max).
 */
export function formatCyclingPower(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "—";
  return `${v.toFixed(2)} W/kg`;
}
