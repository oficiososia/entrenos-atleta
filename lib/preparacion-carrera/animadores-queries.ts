/**
 * LA PÁGINA PARA QUIEN TE ANIMA, en el servidor (F6; puro en `animadores.ts`):
 *   · `verPaginaDelAnimador` — la página pública (`app/animar/[ficha]`), SIN sesión,
 *     con el secreto `preparar_carrera` (`informe_carrera_animadores_ver`);
 *   · `crearEnlaceParaAnimar` / `quitarEnlaceParaAnimar` — el atleta, con SU sesión
 *     (`app/informe-carrera/[id]/animadores`);
 *   · `enlaceVivoParaAnimar` — si tiene uno vivo y hasta cuándo (la RLS solo deja
 *     ver los suyos; la huella no se puede leer).
 * Las RPC son de la migración 45 de entrenos-online
 * (`docs/entregables/aplicar-en-supabase/45-animadores.sql`). Sin ella aplicada,
 * «sin activar»: nunca «no hay nada».
 */
import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import { paginaDelAnimador, resultadoDeCrear, RPC_ANIMADORES, TABLA_ANIMADORES, FICHA_DEL_ANIMADOR, type PaginaDelAnimador, type ResultadoDeCrear } from "./animadores";
import type { ClienteDeMisInformes } from "./mis-informes-queries";
import type { RpcDelFormulario } from "./solicitud-publica";

export async function verPaginaDelAnimador(cliente: RpcDelFormulario, secreto: string, ficha: string): Promise<PaginaDelAnimador | null> {
  if (!FICHA_DEL_ANIMADOR.test(ficha)) return null;
  try {
    const { data, error } = await cliente.rpc(RPC_ANIMADORES.ver, { p_secreto: secreto, p_ficha: ficha });
    if (error) {
      // Sin la ficha en el registro (es la llave).
      console.error("[animadores.ver]", error.code ?? "");
      return null;
    }
    return paginaDelAnimador(data);
  } catch (e) {
    console.error("[animadores.ver]", e instanceof Error ? e.name : "error");
    return null;
  }
}

export async function crearEnlaceParaAnimar(cliente: RpcDelFormulario, informeId: string): Promise<ResultadoDeCrear> {
  try {
    const { data, error } = await cliente.rpc(RPC_ANIMADORES.crear, { p_informe_id: informeId });
    if (error) {
      if (esSinActivar(error)) return { ok: false, motivo: "sin_activar" };
      if (error.code === "42501") return { ok: false, motivo: "no_es_tuyo" };
      console.error("[animadores.crear]", error.code ?? "");
      return { ok: false, motivo: "error" };
    }
    return resultadoDeCrear(data);
  } catch (e) {
    console.error("[animadores.crear]", e instanceof Error ? e.name : "error");
    return { ok: false, motivo: "error" };
  }
}

export async function quitarEnlaceParaAnimar(cliente: RpcDelFormulario, informeId: string): Promise<boolean> {
  try {
    const { error } = await cliente.rpc(RPC_ANIMADORES.quitar, { p_informe_id: informeId });
    if (error) console.error("[animadores.quitar]", error.code ?? "");
    return !error;
  } catch (e) {
    console.error("[animadores.quitar]", e instanceof Error ? e.name : "error");
    return false;
  }
}

export type EnlaceVivo = { ok: true; vivo: { creado: string; caduca: string } | null } | { ok: false; sinActivar: boolean };

/** El enlace vivo de un informe suyo (no quitado y sin caducar), si lo hay. */
export async function enlaceVivoParaAnimar(cliente: ClienteDeMisInformes, informeId: string, ahora = new Date()): Promise<EnlaceVivo> {
  try {
    const { data, error } = await cliente
      .from(TABLA_ANIMADORES)
      .select("creado_at, caduca_at")
      .eq("informe_id", informeId)
      .is("quitado_at", null)
      .gt("caduca_at", ahora.toISOString())
      .maybeSingle();
    if (error) {
      if (!esSinActivar(error)) console.error("[animadores.vivo]", error.code ?? "");
      return { ok: false, sinActivar: esSinActivar(error) };
    }
    const f = data as { creado_at?: string; caduca_at?: string } | null;
    return { ok: true, vivo: f?.creado_at && f.caduca_at ? { creado: f.creado_at, caduca: f.caduca_at } : null };
  } catch (e) {
    console.error("[animadores.vivo]", e instanceof Error ? e.name : "error");
    return { ok: false, sinActivar: false };
  }
}
