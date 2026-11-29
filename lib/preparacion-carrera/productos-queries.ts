/**
 * LEER EL CATÁLOGO DE PRODUCTOS de nutrición (`productos_nutricion`, migración
 * 20261129120000 de entrenos-online; NUTRICION-TOMAS.md §1.1 y §4) para los
 * formularios de Nexo: el de «Preparar una carrera» (con sesión) y el de la
 * página pública (sin sesión: la tabla se lee como `anon`, son los datos del
 * envase). Solo los ACTIVOS, verificados y sin verificar (el selector marca
 * los segundos «sin verificar»).
 *
 * Sin `discrepancia`: es solo para el entrenador (§5) y lo que se pasa al
 * selector viaja al navegador. Con las columnas de la variante (marca →
 * producto → sabor, migración 20261129160000); sin ellas, repite sin ellas. Sin la migración aplicada, `{ ok: false,
 * sinActivar: true }`: el selector deja solo la entrada libre.
 *
 * Lo llaman `app/(app)/preparar-carrera/nuevo/page.tsx` y `app/preparar/[carrera]/page.tsx`.
 * El de entrenos-online es otro (`productos-queries.ts` del entrenador lee también los inactivos).
 */
import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import type { ClienteDelCatalogo, LecturaDelCatalogo } from "./catalogo-queries";
import {
  COLUMNAS_PRODUCTO,
  COLUMNAS_PRODUCTO_SIN_VARIANTES,
  columnasSinDiscrepancia,
  esColumnaQueFalta,
  productoDeFila,
  TABLA_DE_PRODUCTOS,
  type ProductoDeNutricion,
} from "./productos";

/** Los productos activos del catálogo, por marca y nombre. Son unas decenas: PostgREST corta en 1.000. */
export async function leerProductosParaElSelector(cliente: ClienteDelCatalogo): Promise<LecturaDelCatalogo<ProductoDeNutricion[]>> {
  const pedir = (columnas: string) => cliente.from(TABLA_DE_PRODUCTOS).select(columnasSinDiscrepancia(columnas)).eq("activo", true).order("marca").order("nombre");
  try {
    let { data, error } = await pedir(COLUMNAS_PRODUCTO);
    // Sin la migración de las variantes (20261129160000), otra vez sin ellas: el selector va por marca y nombre.
    if (error && esColumnaQueFalta(error)) ({ data, error } = await pedir(COLUMNAS_PRODUCTO_SIN_VARIANTES));
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.productos.leer]", error.code, error.message);
      return { ok: false, sinActivar: esSinActivar(error) };
    }
    const productos = ((data ?? []) as Array<Record<string, unknown>>).map(productoDeFila).filter((p): p is ProductoDeNutricion => p !== null && p.activo);
    return { ok: true, datos: productos };
  } catch (e) {
    console.error("[preparacion.productos.leer]", e);
    return { ok: false, sinActivar: false };
  }
}
