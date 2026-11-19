// ESPEJO de entrenos-online/lib/format.ts — adaptado: solo los formateadores de los que tira lib/zones.ts (formatNumber, formatPaceValue, formatPace, formatCyclingPower), copiados literal; el resto de aquel fichero no se usa aquí. Un arreglo aquí debe llevarse allí (y al revés).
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
 La coma decimal (`"3,80 W/kg"`) entró aquí el 2026-08-28 y en el entrenador
 * el 2026-08-29 (`d58beed`), que además la llevó a `formatNumber`. Desde el
 * lote A3 (2026-10-11) los cinco de aquí abajo (`formatNumber`,
 * `formatPaceValue`, `formatPace`, `formatCyclingPower` y el ayudante de
 * decimales) son otra vez copia LITERAL de los suyos; `npm run espejo:check`
 * lo comprueba.
 *
 * El punto de millar NO se fuerza (`useGrouping` no se pasa): sigue el
 * default de la locale `es-ES`, que agrupa a partir de 5 cifras (convención
 * RAE, ya documentada en `lib/actividades/totales.ts`). En W/kg (rango real 0–10)
 * esto nunca se nota, pero se deja igual que el resto del repo para que no
 * haya dos criterios de agrupación conviviendo — ese fue el error que se
 * corrigió el mismo día en `lib/actividades/format.ts`.
 *
 * ---------------------------------------------------------------------------
 * OJO — HAY DOS `formatPace` EN ESTE REPO Y NO SON LA MISMA FUNCIÓN:
 *
 *   · ESTE (`@/lib/format`)         formatPace(seconds, "100m" | "km")
 *     Entra RITMO en SEGUNDOS por unidad.  formatPace(67, "100m") → "1:07 /100m"
 *
 *   · `@/lib/actividades/format`         formatPace(speed_ms)
 *     Entra VELOCIDAD en m/s y siempre asume /km.  formatPace(4.1) → "4:04/km"
 *
 * Confundirlos NO revienta: devuelven una cadena con pinta de ritmo y el
 * número mal. Comprueba siempre de qué módulo viene el import.
 * ---------------------------------------------------------------------------
 */

/**
 * UN número escrito como se escribe en castellano: **coma decimal** y punto de
 * millar. `formatNumber(0.65, 2)` → `"0,65"`; `formatNumber(21556)` → `"21.556"`.
 *
 * FUENTE ÚNICA de la coma decimal en pantalla. Antes los dos criterios
 * convivían dentro del MISMO fichero (`lib/library/matriz-celda.ts` mezclaba
 * castellano e inglés en la misma prosa que lee el entrenador, y la rejilla
 * imprimía `+14.3%` justo al lado de un `+14,3%` escrito a mano), y catorce
 * sitios repetían a mano el mismo `.toFixed(n).replace(".", ",")`.
 *
 * **El agrupamiento de millar es el de `es-ES`, y que los números de CUATRO
 * cifras no lo lleven es CORRECTO.** `es-ES` define `minimumGroupingDigits = 2`
 * (la convención de la RAE): a partir de cinco cifras se agrupa y por debajo
 * no. Así, `1490` se escribe `"1490"` y `21556` se escribe `"21.556"`.
 * **No es un bug: NO lo "arregles" forzando `useGrouping: "always"`** ni
 * metiendo el punto a mano. En el repo hermano se perdieron horas haciendo
 * justo eso, y el resultado fue dejar las dos convenciones conviviendo — peor
 * que cualquiera de las dos por separado.
 *
 * Sólo para PANTALLA y prosa. La notación de entreno (parser, `stringify`,
 * intervals.icu, `.zwo`, los prompts de `lib/ai/`) escribe el punto inglés a
 * propósito y tiene sus propios formateadores: ver la nota de
 * `formatDuration`.
 *
 * ── `decimals: "auto"` — LOS QUE EL NÚMERO TRAIGA (2026-08-30) ───────────────
 * Cuando en la MISMA fila conviven números de precisiones distintas, no hay un
 * `decimals` fijo que valga: cualquiera que elijas miente en la mitad de los
 * casos. El panel de cumplimiento es el caso puro — su fila es
 * «23,33% obj / 18,8% plan · −4,5%» y ahí conviven tres precisiones:
 * `target_pct` viene de `microcycle_zone_targets` (**medido: 965 filas con dos
 * decimales y 35 con uno**), mientras que `plan_pct` y `delta` los calcula
 * `compliance.ts` con `Math.round(x * 10) / 10`, o sea uno como mucho. Con
 * `2` fijo, esas 35 estrenarían un decimal que el entrenador no escribió; con
 * `1` fijo, las otras 965 perderían el que sí escribió.
 *
 * **Los decimales se LEEN de `String(value)`, no se calculan.** Calcularlos
 * (`v % 1`, `v * 100`…) mete ruido de coma flotante: `0.02 * 100` es
 * `2.0000000000000004` en IEEE-754, y de ahí saldría un tercer decimal que no
 * escribió nadie. Por eso el tope de `MAX_DECIMALES_AUTO`: si un valor llega ya
 * contaminado, se corta donde `Intl` corta por defecto en vez de escupir sus
 * dieciséis dígitos de basura.
 *
 * `"auto"` es para eso y sólo para eso. Si sabes la precisión de lo que
 * escribes —W/kg son dos, la continuidad de la rejilla son tres—, **pásala como
 * número**: es más explícita y no depende de cómo llegue el dato.
 */
export function formatNumber(
  value: number | null | undefined,
  decimals: number | "auto" = 0,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const d = decimals === "auto" ? decimalesQueTrae(value) : decimals;
  return value.toLocaleString("es-ES", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

/**
 * Tope de `decimals: "auto"`. Es el `maximumFractionDigits` que `Intl` usa por
 * defecto, así que cortar aquí no inventa un criterio nuevo: reproduce el que
 * ya aplicaría `toLocaleString` sin opciones.
 */
const MAX_DECIMALES_AUTO = 3;

/** Cuántos decimales TRAE escritos un número, leídos de `String(v)`. */
function decimalesQueTrae(value: number): number {
  const s = String(value);
  // Notación exponencial (`1e-7`): no hay decimales que leer en el texto.
  if (s.includes("e") || s.includes("E")) return MAX_DECIMALES_AUTO;
  const punto = s.indexOf(".");
  if (punto === -1) return 0;
  return Math.min(s.length - punto - 1, MAX_DECIMALES_AUTO);
}

/**
 * El VALOR de un pace, sin unidad: `245` → `"4:05"`.
 *
 * Existe para que quien necesite el número desnudo (los dos extremos de un
 * rango de zona, que no repiten la unidad) NO tenga que partir la salida de
 * `formatPace` por el espacio. Ese `split(" ")[0]` vivía en
 * `lib/zones.ts:formatZoneRange` y era una ida y vuelta silenciosa: bastaba
 * cambiar el separador de `formatPace` para que el rango pasara a leerse
 * `"4:05 /km–4:18 /km"` sin que fallara ningún tipo ni ningún test.
 */
export function formatPaceValue(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const s = Math.round(seconds);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

/**
 * Formatea un pace en segundos como `mm:ss /unidad`.
 *   formatPace(120, "100m") → "2:00 /100m"
 *   formatPace(360, "km")   → "6:00 /km"
 */
export function formatPace(
  seconds: number | null | undefined,
  unit: "100m" | "km",
): string {
  const value = formatPaceValue(seconds);
  if (value === "—") return "—";
  return `${value} /${unit}`;
}

/**
 * Ciclismo: W/kg sostenibles en una zona (Z4 = umbral funcional / FTP,
 * Z6 = VO2max). En castellano: `"4,00 W/kg"`.
 */
export function formatCyclingPower(v: number | null | undefined): string {
  return v == null || !Number.isFinite(v) ? "—" : `${formatNumber(v, 2)} W/kg`;
}

/**
 * Segundos → reloj con segundos («4:59», «1:23:45»), con el nombre que tiene
 * en la app del entrenador: es `formatTimePrecise`, una sola cuenta. Lo usan
 * los ficheros ESPEJO (`lib/segmentos/resumen.ts`), que tienen que importar lo
 * mismo en las dos apps.
 */
export { formatTimePrecise as formatReloj } from "@/lib/actividades/format";
