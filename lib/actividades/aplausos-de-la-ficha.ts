import type { ClienteActividades } from "./leer";

/**
 * LOS APLAUSOS DEL GRUPO a una actividad propia, para la ficha.
 *
 * `grupo_aplausos` no se lee desde el cliente (sin política y con `revoke`):
 * solo `grupo_feed` da el número, y nadie daba los nombres. Esta lectura usa
 * la RPC `grupo_aplausos_de(p_item_tipo, p_item_id)`, en producción desde el
 * 23-dic-2026 (migración `grupo_aplausos_de` de `entrenos-online`; la ejecuta
 * `authenticated`, no `anon`).
 *
 * SUS TRES RESPUESTAS, y qué hace la ficha con cada una:
 *   · un número con nombres (quien pregunta es el DUEÑO del ítem): la sección
 *     con sus caras, «Íñigo R., Marta S. y 5 más han aplaudido».
 *   · un número con la lista de nombres VACÍA (la base no los da, o ninguno
 *     tiene nombre que enseñar): la sección sin caras, «3 personas del grupo
 *     han aplaudido». Con cero, no hay sección.
 *   · el rechazo 42501 (quien pregunta no ve el ítem o no consiente: no está
 *     en un grupo, no comparte sus entrenos, el ítem ya salió del feed): no
 *     hay sección. Es una respuesta normal, no un fallo: ni se enseña ni se
 *     escribe en la consola.
 * Cualquier otro error (la red, una base de pruebas sin la función) acaba
 * igual: sin sección y en silencio. Solo si la función NO EXISTE (PGRST202,
 * 42883) se recuerda en memoria para no volver a preguntar en esta instancia.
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
      // Sin la función: se deja de preguntar. El 42501 (no ve el ítem o no
      // consiente) y lo demás es «sin aplausos», sin ruido.
      if (error.code === "PGRST202" || error.code === "42883") sinFuncion = true;
      return null;
    }
    const fila = (Array.isArray(data) ? data[0] : data) as { n?: unknown; nombres?: unknown } | null | undefined;
    const n = typeof fila?.n === "number" && Number.isFinite(fila.n) ? Math.round(fila.n) : 0;
    if (n <= 0) return null;
    const nombres = Array.isArray(fila?.nombres) ? fila.nombres.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
    return { n, nombres };
  } catch {
    return null;
  }
}
