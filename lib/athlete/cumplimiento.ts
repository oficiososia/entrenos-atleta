/**
 * cumplimiento.ts — la VARA de lo hecho frente a lo puesto, por su porcentaje:
 * 80–120 %, cumplido; 50–80 o 120–150 %, parcial; el resto, fuera de rango.
 *
 * Es la única: la usan cada entreno del calendario (`computeCompliance`, en
 * `calendar.ts`) y lo cumplido por deporte de «La semana pasada»
 * (`cumplidoPorDeporte`, en `semana-del-calendario.ts`). Va aparte y PURA
 * porque `calendar.ts` es `server-only` y el resumen de la semana también lo
 * lee el cliente.
 */
export function cumplimientoDelPorcentaje(pct: number): "ok" | "partial" | "off" {
  if (pct >= 80 && pct <= 120) return "ok";
  if ((pct >= 50 && pct < 80) || (pct > 120 && pct <= 150)) return "partial";
  return "off";
}
