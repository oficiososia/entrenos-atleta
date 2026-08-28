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
 * EXCEPCIÓN EXPLÍCITA (números profesionales, 2026-08-28): `formatCyclingPower`
 * pasó de `.toFixed(2)` crudo (punto inglés: "3.80 W/kg") a `Intl.NumberFormat
 * "es-ES"` (coma: "3,80 W/kg"), encargado expresamente por el dueño de esta
 * app y aplicado por igual a TODOS los formateadores del repo, mirror
 * incluido. `formatPace` no cambió: su mm:ss ya no tenía el bug. Esto SÍ crea
 * una divergencia real con `entrenos-online/lib/format.ts`, que a fecha de
 * este cambio sigue con `.toFixed(2)` sin corregir — hay que llevar el mismo
 * arreglo allí para que el mirror vuelva a ser literal.
 *
 * El punto de millar NO se fuerza (`useGrouping` no se pasa): sigue el
 * default de la locale `es-ES`, que agrupa a partir de 5 cifras (convención
 * RAE, ya documentada en `lib/strava/stats.ts`). En W/kg (rango real 0–10)
 * esto nunca se nota, pero se deja igual que el resto del repo para que no
 * haya dos criterios de agrupación conviviendo — ese fue el error que se
 * corrigió el mismo día en `lib/strava/format.ts`.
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
  return `${v.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} W/kg`;
}
