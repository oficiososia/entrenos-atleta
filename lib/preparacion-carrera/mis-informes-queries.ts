/**
 * Los informes de «Preparar carrera» del ATLETA, con su sesión (RLS de la
 * migración 20261127100000 de entrenos-online: solo los suyos):
 *   · `leerMisInformes` — los de sus fichas, del más próximo al más lejano;
 *   · `pedirMiInforme` — pide (o vuelve a pedir) el de una carrera suya o del
 *     catálogo por `informe_carrera_pedir`: lo deja PENDIENTE; las cifras y la
 *     prosa las escribe el generador (no construido). SIN PESO
 *     (`USAR_PESO_DEL_ATLETA`, decisión DU-10 pendiente): la tabla por kilos.
 * Sin pantalla todavía (la llamará la pantalla de la carrera). Sin la
 * migración: `sinActivar`, nunca «no hay informes».
 */
import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import type { LecturaDelCatalogo } from "./catalogo-queries";
import {
  COLUMNAS_INFORME,
  informeDeFila,
  RPC_PREPARAR,
  TABLAS_PREPARAR,
  validarRespuestas,
  type InformeDeCarrera,
  type RespuestasDelFormulario,
} from "./modelo";

export interface ClienteDeMisInformes {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (tabla: string) => any;
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
}

export async function leerMisInformes(cliente: ClienteDeMisInformes, athleteIds: readonly string[]): Promise<LecturaDelCatalogo<InformeDeCarrera[]>> {
  if (athleteIds.length === 0) return { ok: true, datos: [] };
  try {
    const { data, error } = await cliente
      .from(TABLAS_PREPARAR.informes)
      .select(COLUMNAS_INFORME)
      .in("athlete_id", athleteIds)
      .order("fecha_carrera", { ascending: true, nullsFirst: false });
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.mis_informes]", error.code, error.message);
      return { ok: false, sinActivar: esSinActivar(error) };
    }
    return { ok: true, datos: ((data ?? []) as Array<Record<string, unknown>>).map(informeDeFila) };
  } catch (e) {
    console.error("[preparacion.mis_informes]", e);
    return { ok: false, sinActivar: false };
  }
}

export type ResultadoDePedir =
  | { ok: true; informeId: string }
  | { ok: false; motivo: "sin_activar" | "respuestas" | "demasiadas" | "no_es_tuya" | "error" };

export async function pedirMiInforme(
  cliente: ClienteDeMisInformes,
  pedido: { athleteId: string; catalogoId: string | null; carreraId: string | null; respuestas: RespuestasDelFormulario },
): Promise<ResultadoDePedir> {
  const respuestas = validarRespuestas(pedido.respuestas);
  if (!respuestas) return { ok: false, motivo: "respuestas" };
  if (!pedido.catalogoId && !pedido.carreraId) return { ok: false, motivo: "error" };
  const { data, error } = await cliente.rpc(RPC_PREPARAR.pedir, {
    p_athlete_id: pedido.athleteId,
    p_catalogo_id: pedido.catalogoId,
    p_carrera_id: pedido.carreraId,
    p_respuestas: respuestas,
  });
  if (error) {
    if (esSinActivar(error)) return { ok: false, motivo: "sin_activar" };
    if (error.code === "54000") return { ok: false, motivo: "demasiadas" };
    if (error.code === "42501") return { ok: false, motivo: "no_es_tuya" };
    console.error("[preparacion.pedir]", error.code, error.message);
    return { ok: false, motivo: "error" };
  }
  return typeof data === "string" ? { ok: true, informeId: data } : { ok: false, motivo: "error" };
}
