/**
 * «ME DA IGUAL: CUÁDRAMELO CON PRODUCTOS DE <MARCA>» (6-dic-2026, el dueño): quien
 * elige una marca en «Lo que vas a tomar en carrera» y no quiere escoger producto a
 * producto. NO es un campo nuevo: se traduce aquí, en el navegador, a la MISMA lista
 * de `ProductoElegido` (`{ ref }` del catálogo) que ya lee el motor del entrenador
 * (`leerProductosDelInforme` → `tomasDelPlan`, entrenos-online). El motor reparte en
 * rotación TODOS los que recibe, así que se manda lo mínimo que hace un plan:
 *   · UN gel SIN cafeína de la marca, verificado (solo los verificados cuentan, TM);
 *   · y, SOLO si la persona dijo «sí» a la cafeína y «sí» a haberla probado (R11),
 *     UN gel CON cafeína, verificado, el de MENOS cafeína de la marca y dentro
 *     del tope (`MG_MAX_CAFEINA_POR_TOMA`, el `R11.mg_max_toma` por defecto).
 *     Sin ese permiso no se manda: el motor lo dejaría en «también llevas».
 * Ni bebida (P1: no cuenta) ni barritas (en carrera a pie no entran, P10).
 * De cada grupo, el de hidratos MEDIANOS (ni el más flojo ni el más cargado)
 * y, a igualdad, el primero por nombre: determinista. Si la marca no tiene gel
 * verificado sin cafeína, `null`: la opción no se enseña.
 *
 * Puro. Lo llama `components/preparacion-carrera/elegir-productos.tsx`.
 */

import type { ProductoDeNutricion } from "./productos";

/** El tope de cafeína de UNA toma del motor (`R11.mg_max_toma`, EFSA 2015, en reglas.ts del entrenador). */
export const MG_MAX_CAFEINA_POR_TOMA = 200;

export interface GamaDeLaMarca {
  marca: string;
  sinCafeina: ProductoDeNutricion;
  /** El gel con cafeína de la marca, si lo tiene (se manda solo con permiso). */
  conCafeina: ProductoDeNutricion | null;
}

/** El de hidratos medianos; a igualdad, el primero por nombre. */
function mediano(xs: readonly ProductoDeNutricion[]): ProductoDeNutricion | null {
  if (xs.length === 0) return null;
  const orden = [...xs].sort((a, b) => (a.hidratos_g ?? 0) - (b.hidratos_g ?? 0) || a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
  return orden[Math.floor((orden.length - 1) / 2)]!;
}

/** Los geles de la marca que cuentan en el reparto: activos, verificados y con hidratos y cafeína conocidos. */
const gelesQueCuentan = (catalogo: readonly ProductoDeNutricion[], marca: string) =>
  catalogo.filter((p) => p.marca === marca && p.tipo === "gel" && p.activo !== false && p.verificado && p.hidratos_g !== null && p.hidratos_g > 0 && p.cafeina_mg !== null);

/** La gama que se manda por una marca, o `null` si no tiene un gel verificado sin cafeína. */
export function gamaDeLaMarca(catalogo: readonly ProductoDeNutricion[], marca: string): GamaDeLaMarca | null {
  const geles = gelesQueCuentan(catalogo, marca);
  const sinCafeina = mediano(geles.filter((p) => p.cafeina_mg === 0));
  if (!sinCafeina) return null;
  // Con cafeína: el de MENOS cafeína (lo prudente; el tope es de toda la carrera) y, entre esos, el de hidratos medianos.
  const conCafe = geles.filter((p) => p.cafeina_mg! > 0 && p.cafeina_mg! <= MG_MAX_CAFEINA_POR_TOMA);
  const menos = Math.min(...conCafe.map((p) => p.cafeina_mg!));
  const conCafeina = mediano(conCafe.filter((p) => p.cafeina_mg === menos));
  return { marca, sinCafeina, conCafeina };
}

/** Los productos que van al motor: el sin cafeína y, solo con permiso (sí y ya probada), el con cafeína. */
export function productosDeLaGama(g: GamaDeLaMarca, cafeina: { quiere: string | null; probada: string | null }): ProductoDeNutricion[] {
  const conPermiso = cafeina.quiere === "si" && cafeina.probada === "si";
  return conPermiso && g.conCafeina ? [g.sinCafeina, g.conCafeina] : [g.sinCafeina];
}
