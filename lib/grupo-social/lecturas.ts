import "server-only";

/**
 * LAS LECTURAS de `/grupo` (y de la cabecera de `/coach`): cada pieza llama a
 * su RPC de la sección social (`contrato.ts`) con la sesión del atleta y
 * devuelve una `Lectura` (`pantalla.ts`) que distingue «no compartes»
 * (reciprocidad), «eres menor» y «la consulta falló» — nunca un fallo
 * disfrazado de «no hay datos».
 *
 * Todo cruza atletas por RPC SECURITY DEFINER (sin clave de servicio): la
 * base decide qué se ve (grupo, consentimiento, edad) y aquí solo se valida
 * la forma antes de pintarla.
 *
 * Quién lo llama: `app/(app)/grupo/page.tsx`, `app/(app)/grupo/actions.ts`
 * (cargar más, comentarios, la ficha al guardar) y `app/(app)/coach/page.tsx`
 * (¿tiene grupo?).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  BUCKET_GRUPO,
  RPC_GRUPO,
  type FilaComentario,
  type FilaFeed,
  type FilaInsignia,
  type FilaMisAjustes,
  type FilaRanking,
  type FilaTablon,
  type ItemTipo,
} from "@/lib/grupo-social/contrato";
import {
  esFuncionSinDesplegar,
  esSemanaNoPermitida,
  filaDeMeta,
  filasDeFeed,
  lecturaDeError,
  type Lectura,
  type MetaLeida,
} from "@/lib/grupo-social/pantalla";
import { esClaveRanking } from "@/lib/grupo-social/rankings";
import { entradaDeEstadisticas, vitrinaDe, type Vitrina } from "@/lib/grupo-social/vitrina";
import type { FilaMetaMes } from "@/lib/grupo-social/metas-mes";

type Supa = Pick<SupabaseClient, "rpc" | "storage">;

/** Lo que dura la URL firmada de una foto del tablón (como las del chat). */
const SEGUNDOS_URL_FIRMADA = 60 * 60;

/** Cuántos ítems pide cada página del feed. */
export const PAGINA_DEL_FEED = 20;

/* ── ¿Tiene grupo? ──────────────────────────────────────────────────────── */

export type MiGrupo =
  | { estado: "con_grupo"; ajustes: FilaMisAjustes & { group_id: string } }
  | { estado: "sin_grupo" }
  /** La migración del grupo aún no está en la base: la pestaña sigue en el chat. */
  | { estado: "no_disponible" }
  | { estado: "fallo"; mensaje: string };

function filaDeAjustes(x: Record<string, unknown>): FilaMisAjustes {
  return {
    athlete_id: String(x.athlete_id ?? ""),
    group_id: typeof x.group_id === "string" ? x.group_id : null,
    group_nombre: typeof x.group_nombre === "string" ? x.group_nombre : null,
    comparte_entrenos: x.comparte_entrenos === true,
    comparte_insignias: x.comparte_insignias === true,
    en_rankings: x.en_rankings === true,
    consentido_en: typeof x.consentido_en === "string" ? x.consentido_en : null,
    consentimiento_version: typeof x.consentimiento_version === "string" ? x.consentimiento_version : null,
    es_menor: x.es_menor === true,
  };
}

/**
 * La ficha con grupo y sus tres consentimientos (`grupo_mis_ajustes`).
 *
 * Con varias fichas de atleta en el mismo usuario, la que manda es la que la
 * BASE usa para todo lo del grupo (`private.grupo_contexto`: la primera
 * membresía por `added_at`), no la de `requireAthlete`: si la pantalla
 * eligiera otra, pintaría el nombre y los consentimientos de un grupo con el
 * feed, la meta y los rankings de otro. `grupo_mis_ajustes` devuelve las
 * fichas con grupo primero y en ese mismo orden (`(group_id is null),
 * added_at`), así que su primera fila con grupo ES la de `grupo_contexto`.
 * Por eso no recibe el id del atleta de la sesión.
 */
export async function leerMiGrupo(supabase: Pick<SupabaseClient, "rpc">): Promise<MiGrupo> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.misAjustes);
  if (error) {
    if (esFuncionSinDesplegar(error)) return { estado: "no_disponible" };
    console.error("[grupo] grupo_mis_ajustes", error.message);
    return { estado: "fallo", mensaje: error.message };
  }
  const fila = (Array.isArray(data) ? data : [])
    .map((x) => filaDeAjustes(x as Record<string, unknown>))
    .find((f): f is FilaMisAjustes & { group_id: string } => f.group_id !== null && f.athlete_id !== "");
  return fila ? { estado: "con_grupo", ajustes: fila } : { estado: "sin_grupo" };
}

/* ── Tablón ─────────────────────────────────────────────────────────────── */

export interface EntradaTablon extends FilaTablon {
  /** URL firmada de la foto; `null` si no hay foto o no se pudo firmar (se dice en pantalla). */
  fotoUrl: string | null;
}

export async function leerTablon(supabase: Supa, limite = 10): Promise<Lectura<EntradaTablon[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.tablonLeer, { p_limite: limite });
  if (error) {
    console.error("[grupo] grupo_tablon_leer", error.message);
    return lecturaDeError(error);
  }
  const filas = (Array.isArray(data) ? data : []).filter(
    (x): x is FilaTablon => !!x && typeof x.id === "string" && typeof x.cuerpo === "string",
  );
  const rutas = filas.map((f) => f.adjunto_path).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (rutas.length > 0) {
    const { data: firmadas, error: e } = await supabase.storage
      .from(BUCKET_GRUPO)
      .createSignedUrls(rutas, SEGUNDOS_URL_FIRMADA);
    if (e) console.error("[grupo] firmar fotos del tablón", e.message);
    for (const s of firmadas ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return {
    estado: "ok",
    datos: filas.map((f) => ({ ...f, fotoUrl: f.adjunto_path ? urls.get(f.adjunto_path) ?? null : null })),
  };
}

/* ── Meta común y rankings ──────────────────────────────────────────────── */

/**
 * El atleta solo puede pedir la semana actual o la anterior: otra semana es
 * 22023 (`esSemanaNoPermitida`). Nexo pide siempre la actual (sin
 * `p_semana`), así que si llega es un fallo de verdad (reloj, zona horaria o
 * un cambio de la base): se pinta como fallo y se registra con su nombre.
 */
function registrarFalloDeSemana(fn: string, error: { message?: string | null; code?: string | null }): void {
  if (esSemanaNoPermitida(error)) {
    console.error(`[grupo] ${fn}: semana no permitida para el atleta (22023)`, error.message);
    return;
  }
  console.error(`[grupo] ${fn}`, error.message);
}

export async function leerMeta(supabase: Supa): Promise<Lectura<MetaLeida | null>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.metaSemana);
  if (error) {
    registrarFalloDeSemana("grupo_meta_semana", error);
    return lecturaDeError(error);
  }
  return { estado: "ok", datos: filaDeMeta(data) };
}

export async function leerRankings(supabase: Supa): Promise<Lectura<FilaRanking[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.rankingsSemana);
  if (error) {
    // `sin_consentimiento` aquí es lo esperado si no está en los rankings: no se registra.
    if (lecturaDeError(error).estado === "fallo") registrarFalloDeSemana("grupo_rankings_semana", error);
    return lecturaDeError(error);
  }
  const filas = (Array.isArray(data) ? data : []).filter(
    (x): x is FilaRanking =>
      !!x && esClaveRanking(x.ranking) && typeof x.athlete_id === "string" && Number.isFinite(Number(x.puesto)),
  );
  return { estado: "ok", datos: filas.map((f) => ({ ...f, puesto: Number(f.puesto), es_mio: f.es_mio === true })) };
}

/* ── Feed ───────────────────────────────────────────────────────────────── */

/** Una página del feed: la siguiente se pide con el `cursor_feed` de la última. */
export async function leerFeed(supabase: Supa, antes: string | null, limite = PAGINA_DEL_FEED): Promise<Lectura<FilaFeed[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.feed, { p_antes: antes, p_limite: limite });
  if (error) {
    if (lecturaDeError(error).estado === "fallo") console.error("[grupo] grupo_feed", error.message);
    return lecturaDeError(error);
  }
  return { estado: "ok", datos: filasDeFeed(data) };
}

/* ── Comentarios ────────────────────────────────────────────────────────── */

export async function leerComentarios(supabase: Supa, tipo: ItemTipo, id: string): Promise<Lectura<FilaComentario[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.comentariosDe, { p_item_tipo: tipo, p_item_id: id });
  if (error) {
    console.error("[grupo] grupo_comentarios_de", error.message);
    return lecturaDeError(error);
  }
  const filas = (Array.isArray(data) ? data : []).filter(
    (x): x is FilaComentario => !!x && typeof x.id === "string" && typeof x.cuerpo === "string",
  );
  return { estado: "ok", datos: filas };
}

/* ── Mis insignias ──────────────────────────────────────────────────────── */

/**
 * La vitrina: lo otorgado (`grupo_insignias_de`) y, para el progreso, su
 * serie (`grupo_mis_estadisticas_para_insignias`). Si la serie falla, la
 * vitrina sale igual con lo otorgado y sin próximas (`seriesFallo`); si falla
 * lo otorgado, es un fallo entero.
 *
 * `athleteId` es la ficha del grupo (`leerMiGrupo`): las dos RPC, sin él,
 * devuelven TODAS las fichas del usuario, y la vitrina mezclaría insignias.
 */
export async function leerVitrina(
  supabase: Supa,
  athleteId: string,
  hoy: string,
  /** Las metas del mes en curso (`leerMetasMes`): «Meta del mes» y «Récord del grupo» en camino y próximas. */
  metas: readonly FilaMetaMes[] = [],
): Promise<Lectura<Vitrina & { seriesFallo: boolean }>> {
  const [ins, est] = await Promise.all([
    supabase.rpc(RPC_GRUPO.insigniasDe, { p_athlete_id: athleteId }),
    supabase.rpc(RPC_GRUPO.misEstadisticasParaInsignias),
  ]);
  if (ins.error) {
    console.error("[grupo] grupo_insignias_de", ins.error.message);
    return lecturaDeError(ins.error);
  }
  if (est.error) console.error("[grupo] grupo_mis_estadisticas_para_insignias", est.error.message);
  const otorgadas = (Array.isArray(ins.data) ? ins.data : []).filter(
    (x): x is FilaInsignia =>
      !!x && typeof x.clave === "string" && typeof x.ganada_en === "string" && (x.athlete_id == null || x.athlete_id === athleteId),
  );
  const entrada = est.error ? null : entradaDeEstadisticas(Array.isArray(est.data) ? est.data : [], athleteId);
  return { estado: "ok", datos: { ...vitrinaDe(otorgadas, entrada, hoy, undefined, metas), seriesFallo: !!est.error } };
}
