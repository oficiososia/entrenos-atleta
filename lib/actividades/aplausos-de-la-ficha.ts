import type { ClienteActividades } from "./leer";

/**
 * LOS APLAUSOS DEL GRUPO a una actividad propia, para la ficha.
 *
 * `grupo_aplausos` no se lee desde el cliente (sin política y con `revoke`):
 * solo `grupo_feed` da el número, y nadie da los nombres. Esta lectura usa la
 * RPC `grupo_aplausos_de`, que vive en una migración de `entrenos-online`
 * (`20261223120000_grupo_aplausos_de.sql`) TODAVÍA SIN APLICAR. Hasta que se
 * aplique, PostgREST responde que la función no existe (PGRST202): se
 * recuerda en memoria, la ficha no pinta la sección y no se vuelve a
 * preguntar en esta instancia del servidor.
 *
 * El ítem es el del FEED: la sesión del plan si la actividad casó con una
 * (`sesion`, id de `workout_assignments`); si no, la actividad de
 * intervals.icu (`actividad`). Lo que solo llega por TrainingPeaks no está en
 * el feed y no tiene aplausos.
 */
export interface AplausosDeLaFicha {
  n: number;
  /** Nombres de pila de los primeros, como los enseña Grupo. */
  nombres: string[];
}

let sinFuncion = false;

type ConRpc = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { code?: string | null; message?: string | null } | null }>;
};

export async function leerAplausosDeLaFicha(
  supabase: ClienteActividades,
  item: { tipo: "sesion" | "actividad"; id: string } | null,
): Promise<AplausosDeLaFicha | null> {
  if (!item || sinFuncion) return null;
  try {
    const { data, error } = await (supabase as unknown as ConRpc).rpc("grupo_aplausos_de", {
      p_item_tipo: item.tipo,
      p_item_id: item.id,
    });
    if (error) {
      // Sin la migración: se deja de preguntar. Lo demás (no es de un grupo,
      // ya no se enseña en el feed) es simplemente «sin aplausos».
      if (error.code === "PGRST202" || error.code === "42883") sinFuncion = true;
      return null;
    }
    const fila = (Array.isArray(data) ? data[0] : data) as { n?: unknown; nombres?: unknown } | null | undefined;
    const n = typeof fila?.n === "number" ? fila.n : 0;
    if (n <= 0) return null;
    const nombres = Array.isArray(fila?.nombres) ? fila.nombres.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
    return { n, nombres };
  } catch {
    return null;
  }
}
