/**
 * LEER EL CATÁLOGO DE PRODUCTOS de nutrición (`productos_nutricion`, migración
 * 20261129120000 de entrenos-online; NUTRICION-TOMAS.md §1.1 y §4) para los
 * formularios de Nexo: el de «Preparar una carrera» (con sesión) y el de la
 * página pública (sin sesión: la tabla se lee como `anon`, son los datos del
 * envase). Solo los ACTIVOS, verificados y sin verificar (el selector marca
 * los segundos «sin verificar»).
 *
 * Sin `discrepancia`: es solo para el entrenador (§5) y lo que se pasa al
 * selector viaja al navegador. Sin la migración aplicada, `{ ok: false,
 * sinActivar: true }`: el selector deja solo la entrada libre.
 *
 * Lo llaman `app/(app)/preparar-carrera/nuevo/page.tsx` y `app/preparar/[carrera]/page.tsx`.
 * El de entrenos-online es otro (`productos-queries.ts` del entrenador lee también los inactivos).
 */
import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import type { ClienteDelCatalogo, LecturaDelCatalogo } from "./catalogo-queries";
import { productoDeFila, TABLA_DE_PRODUCTOS, type ProductoDeNutricion } from "./productos";

/** Lo que se pide: todo lo que pinta el selector, sin `discrepancia` (solo la ve el entrenador). */
const COLUMNAS_DEL_SELECTOR =
  "id, clave, marca, nombre, tipo, unidad_ml, unidad_g, hidratos_g, cafeina_mg, sodio_mg, sodio_origen, verificado, fuente_url, fuente_tipo, verificado_at, activo";

/** Los productos activos del catálogo, por marca y nombre. Son unas decenas: PostgREST corta en 1.000. */
export async function leerProductosParaElSelector(cliente: ClienteDelCatalogo): Promise<LecturaDelCatalogo<ProductoDeNutricion[]>> {
  try {
    const { data, error } = await cliente.from(TABLA_DE_PRODUCTOS).select(COLUMNAS_DEL_SELECTOR).eq("activo", true).order("marca").order("nombre");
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
