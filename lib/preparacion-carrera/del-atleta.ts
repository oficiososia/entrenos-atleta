/**
 * «PREPARAR CARRERA» PARA EL ATLETA DE NEXO, con su sesión. Nexo PIDE al
 * entrenador y pinta lo que él aprobó; no genera nada (MOTOR-UNICO §6):
 *   · `carrerasParaPreparar` — las de sus objetivos que su entrenador enlazó al
 *     catálogo (`carreras.catalogo_id`) y las del catálogo común de los
 *     próximos 11 meses;
 *   · `solicitarMiInforme` — se lo pide a su entrenador
 *     (`informe_carrera_solicitar`): crea o actualiza el expediente SIN tocar
 *     lo aprobado (D6: si vuelve a pedir, sigue viendo lo entregado);
 *   · `leerMiInforme` — uno suyo (la RLS solo deja los suyos; la fila solo
 *     tiene lo aprobado);
 *   · `estadoParaElAtleta` — lo que enseña la lista, de las columnas del
 *     ciclo de la propia fila: esperando, listo, actualizado, cambio pedido o
 *     rechazado con su motivo (D12);
 *   · `nombresDeLasCarreras` — el nombre de las que aún no tienen nada
 *     aprobado (su fila no trae la foto de la carrera).
 * SIN PESO (`USAR_PESO_DEL_ATLETA = false`) y sin nada de salud.
 *
 * Sin la migración aplicada: `sinActivar`, nunca «no hay nada». Lo llaman
 * las pantallas y la acción de `app/(app)/preparar-carrera/` y
 * `app/informe-carrera/[id]`.
 */
import "server-only";

import { esChatSinActivar as esSinActivar } from "@/lib/grupo-chat/contrato";
import { todayIso } from "@/lib/athlete/agenda";
import { fetchMyGoalEvents } from "@/lib/athlete/goal-events";

import { leerCatalogo, type LecturaDelCatalogo } from "./catalogo-queries";
import type { ClienteDeMisInformes } from "./mis-informes-queries";
import {
  COLUMNAS_INFORME,
  informeDeFila,
  RPC_PREPARAR,
  TABLAS_PREPARAR,
  validarRespuestas,
  type EntradaDelCatalogo,
  type InformeDeCarrera,
  type RespuestasDelFormulario,
} from "./modelo";
import { sumarDias } from "./reglas";

export interface ObjetivoParaPreparar {
  carreraId: string;
  catalogoId: string;
  nombre: string;
  fecha: string;
  prioridad: string;
}

export interface CarrerasParaPreparar {
  objetivos: ObjetivoParaPreparar[];
  catalogo: EntradaDelCatalogo[];
}

/** Meses del catálogo que se ofrecen (la D-7 cae siempre dentro del plazo: CHECKLIST A-08). */
export const MESES_DEL_CATALOGO = 11;

export async function carrerasParaPreparar(cliente: ClienteDeMisInformes, athleteId: string, hoy = todayIso()): Promise<LecturaDelCatalogo<CarrerasParaPreparar>> {
  const hasta = sumarDias(hoy, MESES_DEL_CATALOGO * 30);
  const catalogo = await leerCatalogo(cliente, { desde: hoy, hasta });
  if (!catalogo.ok) return catalogo;

  // Sus objetivos con ficha del catálogo. `catalogo_id` llega con la migración
  // 24: sin ella, la columna no existe y la lista sale vacía (no rompe nada).
  const objetivos: ObjetivoParaPreparar[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eventos = await fetchMyGoalEvents(cliente as any, athleteId);
  const futuras = (eventos ?? []).filter((e) => e.event_date >= hoy && e.carrera_id);
  if (futuras.length > 0) {
    try {
      const { data, error } = await cliente
        .from("carreras")
        .select("id, catalogo_id")
        .in("id", futuras.map((e) => e.carrera_id));
      if (error) {
        if (!esSinActivar(error) && error.code !== "42703") console.error("[preparacion.objetivos]", error.code, error.message);
      } else {
        const porCarrera = new Map(((data ?? []) as Array<{ id: string; catalogo_id: string | null }>).map((f) => [f.id, f.catalogo_id]));
        for (const e of futuras) {
          const catalogoId = porCarrera.get(e.carrera_id!);
          if (catalogoId) objetivos.push({ carreraId: e.carrera_id!, catalogoId, nombre: e.name, fecha: e.event_date, prioridad: e.priority });
        }
      }
    } catch (e) {
      console.error("[preparacion.objetivos]", e);
    }
  }
  return { ok: true, datos: { objetivos, catalogo: catalogo.datos } };
}

export async function leerMiInforme(cliente: ClienteDeMisInformes, informeId: string): Promise<LecturaDelCatalogo<InformeDeCarrera | null>> {
  try {
    const { data, error } = await cliente.from(TABLAS_PREPARAR.informes).select(COLUMNAS_INFORME).eq("id", informeId).maybeSingle();
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.mi_informe]", error.code, error.message);
      return { ok: false, sinActivar: esSinActivar(error) };
    }
    return { ok: true, datos: data ? informeDeFila(data as Record<string, unknown>) : null };
  } catch (e) {
    console.error("[preparacion.mi_informe]", e);
    return { ok: false, sinActivar: false };
  }
}

/* ── Pedírselo al entrenador ──────────────────────────────────────────── */

export type ResultadoDeSolicitar =
  | { ok: true; informeId: string | null }
  | { ok: false; motivo: "sin_activar" | "respuestas" | "demasiadas" | "no_es_tuya" | "error" };

/** Se lo pide a su entrenador (`informe_carrera_solicitar`, MOTOR-UNICO §4.6): deja el expediente «solicitado»; no genera ni toca lo entregado. */
export async function solicitarMiInforme(
  cliente: ClienteDeMisInformes,
  pedido: { athleteId: string; catalogoId: string | null; carreraId: string | null; respuestas: RespuestasDelFormulario },
): Promise<ResultadoDeSolicitar> {
  const respuestas = validarRespuestas(pedido.respuestas);
  if (!respuestas) return { ok: false, motivo: "respuestas" };
  if (!pedido.catalogoId && !pedido.carreraId) return { ok: false, motivo: "error" };
  try {
    const { data, error } = await cliente.rpc(RPC_PREPARAR.solicitarDelAtleta, {
      p_athlete_id: pedido.athleteId,
      p_catalogo_id: pedido.catalogoId,
      p_carrera_id: pedido.carreraId,
      p_respuestas: respuestas,
    });
    if (error) {
      if (esSinActivar(error)) return { ok: false, motivo: "sin_activar" };
      if (error.code === "54000") return { ok: false, motivo: "demasiadas" };
      if (error.code === "42501") return { ok: false, motivo: "no_es_tuya" };
      console.error("[preparacion.solicitar]", error.code, error.message);
      return { ok: false, motivo: "error" };
    }
    return { ok: true, informeId: typeof data === "string" ? data : null };
  } catch (e) {
    console.error("[preparacion.solicitar]", e instanceof Error ? e.name : "error");
    return { ok: false, motivo: "error" };
  }
}

/* ── Lo que enseña la lista ───────────────────────────────────────────── */

export type EstadoParaElAtleta =
  | { clave: "esperando" }
  | { clave: "rechazado"; motivo: string | null }
  | { clave: "listo" | "actualizado" | "cambio_pedido"; motivo: string | null };

/** Lo que mira `estadoParaElAtleta` de la fila (todo en `COLUMNAS_INFORME`). */
export type CicloDelInforme = Pick<InformeDeCarrera, "estado" | "entregas_n" | "solicitado_at" | "rechazado_at" | "rechazo_motivo" | "entregado_at" | "generado_at">;

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

/**
 * Lo que ve el atleta de un expediente (MOTOR-UNICO §6). Puro.
 *   · Sin nada entregado (`pendiente`): «esperando», o «rechazado» si el
 *     entrenador rechazó la última petición (D12). `error` no se enseña: es
 *     cosa del entrenador.
 *   · `listo`: «cambio_pedido» si hay una petición posterior a lo entregado y
 *     sin rechazar (D6); si no, «actualizado» (`entregas_n > 1`: se le han
 *     entregado versiones distintas; `version` cuenta también los borradores)
 *     o «listo». Un cambio rechazado deja lo entregado y trae su motivo.
 */
export function estadoParaElAtleta(i: CicloDelInforme): EstadoParaElAtleta {
  const pedida = ms(i.solicitado_at);
  const rechazada = ms(i.rechazado_at);
  const rechazoVigente = rechazada !== null && (pedida === null || rechazada >= pedida);
  const motivo = rechazoVigente ? i.rechazo_motivo : null;
  if (i.estado !== "listo") return rechazoVigente ? { clave: "rechazado", motivo } : { clave: "esperando" };
  const entregada = ms(i.entregado_at) ?? ms(i.generado_at);
  if (pedida !== null && entregada !== null && pedida > entregada && !rechazoVigente) return { clave: "cambio_pedido", motivo: null };
  return { clave: i.entregas_n > 1 ? "actualizado" : "listo", motivo };
}

/** El nombre de cada ficha del catálogo (lo que aún no tiene nada aprobado no trae la foto de la carrera). */
export async function nombresDeLasCarreras(cliente: ClienteDeMisInformes, catalogoIds: readonly string[]): Promise<Map<string, string>> {
  const fuera = new Map<string, string>();
  const ids = [...new Set(catalogoIds)];
  if (ids.length === 0) return fuera;
  try {
    const { data, error } = await cliente.from(TABLAS_PREPARAR.catalogo).select("id, nombre").in("id", ids);
    if (error) {
      if (!esSinActivar(error)) console.error("[preparacion.nombres]", error.code, error.message);
      return fuera;
    }
    for (const f of (data ?? []) as Array<{ id: string; nombre: string | null }>) if (f.nombre) fuera.set(f.id, f.nombre);
  } catch (e) {
    console.error("[preparacion.nombres]", e instanceof Error ? e.name : "error");
  }
  return fuera;
}
