/**
 * LAS TABLAS DEL INFORME EN EL MÓVIL: cuáles se leen mejor «apiladas» (cada
 * fila, un bloque: su primera celda de título, las cifras cortas en una línea
 * con su etiqueta y el texto largo debajo, a todo el ancho) y qué etiqueta
 * lleva cada celda. Puro: recibe los textos de la cabecera y de las filas y
 * devuelve el reparto. Lo aplica `components/preparacion-carrera/tablas-apiladas.tsx`
 * sobre el papel ya pintado (solo pantalla, por debajo de 640 px: el A4 no cambia).
 *
 * Por qué así y no en cada tabla: el pintor del informe (`informe-impreso*.tsx`,
 * `logistica-del-informe.tsx`) es el mismo del A4 y del entrenador; la pantalla
 * del móvil es solo de Nexo.
 */

/** Más de esto, la columna es «larga»: va en su propio renglón, a todo el ancho. */
export const LARGO_DE_UNA_CELDA = 24;

/**
 * Tablas que se quedan como tabla en el móvil (por una de sus cabeceras):
 *   · «Dan» — los avituallamientos: diecisiete filas de cifras cortas que
 *     se comparan de un vistazo en columnas; apiladas serían el triple de largas;
 *   · «Por ejemplo» — la carga comida a comida: ya tiene su forma de móvil en
 *     `informe-impreso.module.css` (`.tablaCarga`).
 */
const SE_QUEDAN = new Set(["dan", "por ejemplo"]);

/**
 * Las cabeceras de un texto que se entiende sin su etiqueta («Avenida de María
 * Luisa», «Tu gel · …»): la columna principal del bloque. Una hora o un horario
 * largo («Vie 19 10:00–20:00 · Sáb 20 …») no: lleva su etiqueta («Cuándo», «Sáb 20»).
 */
const SE_LEEN_SOLAS = new Set(["qué", "dónde", "qué dan", "nombre"]);

/** Cifras cortas que se entienden sin su etiqueta («domingo 24 de enero»): repetirla en cada fila es ruido. */
const SIN_ETIQUETA = new Set(["fecha"]);

export interface RepartoDeLaTabla {
  /**
   * Cada columna: su etiqueta (la de la cabecera), si es larga, si es LA principal (el
   * texto que se entiende solo, sin etiqueta, como «Dónde» o «Qué»; puede no haberla),
   * si una cifra corta va sin etiqueta («Fecha») y si pide un prefijo («km 5»).
   */
  columnas: Array<{ etiqueta: string; larga: boolean; principal: boolean; sinEtiqueta: boolean; prefijo: string | null }>;
}

const normal = (t: string) => t.replace(/\s+/g, " ").trim();

/** Una celda sin dato («—»): no se pinta en el bloque. */
export const esVacia = (t: string) => /^[—–-]?$/.test(normal(t));

/**
 * ¿Se apila? Con dos columnas o más, alguna larga (con dos, la primera), el mismo
 * número de celdas en todas las filas y ninguna cabecera de `SE_QUEDAN`. Si no,
 * `null`: se queda tabla.
 */
export function repartoDeLaTabla(cabeceras: readonly string[], filas: ReadonlyArray<readonly string[]>): RepartoDeLaTabla | null {
  const cab = cabeceras.map(normal);
  if (cab.length < 2 || filas.length === 0) return null;
  if (cab.some((c) => SE_QUEDAN.has(c.toLowerCase()))) return null;
  if (filas.some((f) => f.length !== cab.length)) return null;
  const largos = cab.map((_, i) => Math.max(...filas.map((f) => normal(f[i] ?? "").length)));
  // La principal: la primera columna larga, después del título, de las que se leen solas (`SE_LEEN_SOLAS`).
  const principal = cab.findIndex((c, i) => i > 0 && largos[i]! > LARGO_DE_UNA_CELDA && SE_LEEN_SOLAS.has(c.toLowerCase()));
  const columnas = cab.map((etiqueta, i) => ({
    etiqueta,
    larga: largos[i]! > LARGO_DE_UNA_CELDA,
    principal: i === principal,
    sinEtiqueta: SIN_ETIQUETA.has(etiqueta.toLowerCase()),
    // Una primera columna de kilómetros («5», «12,5») no se entiende sola: «km 5».
    prefijo: i === 0 && /^km$/i.test(etiqueta) ? "km" : null,
  }));
  if (!columnas.some((c) => c.larga)) return null;
  // Dos columnas, la primera corta («Hora · Qué» del día D): como tabla se lee mejor; apilada, un renglón más por fila.
  if (columnas.length === 2 && !columnas[0]!.larga) return null;
  return { columnas };
}
