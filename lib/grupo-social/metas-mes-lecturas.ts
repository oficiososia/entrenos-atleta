import "server-only";

/**
 * LA LECTURA de las metas mensuales del grupo (`grupo_metas_mes`, migración
 * `entrenos-online/supabase/migrations/20261108120000_metas_mensuales_grupo.sql`).
 * Una sola RPC que devuelve el AGREGADO del grupo (sin nada de otros atletas)
 * y lo propio del que mira. SOLO LEE (migración 20261115100000): el mes lo
 * abre el cron diario del entrenador; si aún no está abierto, la base calcula
 * la foto de ahora sin escribir. Mientras la migración no esté aplicada, la función
 * no existe en la base: la tarjeta simplemente no sale (`no_disponible`), igual
 * que la pestaña Grupo sin su migración. Un fallo real es un fallo, nunca «sin
 * metas».
 *
 * Quién lo llama: `app/(app)/grupo/page.tsx`. Pura: `metas-mes.ts`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  filasDeHistorial,
  filasDeMetas,
  MESES_DE_HISTORIAL,
  type FilaDeHistorial,
  type FilaMetaMes,
} from "@/lib/grupo-social/metas-mes";
import { esFuncionSinDesplegar } from "@/lib/grupo-social/pantalla";

type Supa = Pick<SupabaseClient, "rpc">;

export type LecturaDeMetas =
  | { estado: "ok"; datos: FilaMetaMes[] }
  | { estado: "no_disponible" }
  | { estado: "fallo"; mensaje: string };

/** Las metas de un mes («YYYY-MM», por defecto el actual) del grupo del atleta. */
export async function leerMetasMes(supabase: Supa, mes?: string): Promise<LecturaDeMetas> {
  const { data, error } = await supabase.rpc("grupo_metas_mes", mes ? { p_mes: `${mes}-01` } : {});
  if (error) {
    if (esFuncionSinDesplegar(error)) return { estado: "no_disponible" };
    console.error("[grupo] grupo_metas_mes", error.message);
    return { estado: "fallo", mensaje: error.message ?? "error desconocido" };
  }
  return { estado: "ok", datos: filasDeMetas(data) };
}

export type LecturaDeHistorial =
  | { estado: "ok"; datos: FilaDeHistorial[] }
  | { estado: "no_disponible" }
  | { estado: "fallo"; mensaje: string };

/**
 * El historial de las metas (`grupo_metas_historial`, migración 20261109110000):
 * los últimos meses abiertos del grupo (agregado) y, de los demás, solo lo
 * propio. Sin la migración, `no_disponible`: la hoja de detalle sale solo con
 * el mes en curso.
 */
export async function leerHistorialDeMetas(supabase: Supa, meses = MESES_DE_HISTORIAL): Promise<LecturaDeHistorial> {
  const { data, error } = await supabase.rpc("grupo_metas_historial", { p_meses: meses });
  if (error) {
    if (esFuncionSinDesplegar(error)) return { estado: "no_disponible" };
    console.error("[grupo] grupo_metas_historial", error.message);
    return { estado: "fallo", mensaje: error.message ?? "error desconocido" };
  }
  return { estado: "ok", datos: filasDeHistorial(data) };
}
