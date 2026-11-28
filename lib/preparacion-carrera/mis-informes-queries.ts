/**
 * Los informes de «Preparar carrera» del ATLETA, con su sesión (RLS de la
 * migración 20261127100000 de entrenos-online: solo los suyos):
 *   · `leerMisInformes` — los de sus fichas, del más próximo al más lejano;
 * El atleta lo pide con `solicitarMiInforme` (`del-atleta.ts`); la fila solo
 * trae lo que su entrenador aprobó.
 * Lo llama la lista de `app/(app)/preparar-carrera/`. Sin la migración:
 * `sinActivar`, nunca «no hay informes».
 */
import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";

import type { LecturaDelCatalogo } from "./catalogo-queries";
import { COLUMNAS_INFORME, informeDeFila, TABLAS_PREPARAR, type InformeDeCarrera } from "./modelo";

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
