import "server-only";

/**
 * LAS LECTURAS del grupo para «Hoy» y para el detalle de un día. Las mismas
 * RPC que `/grupo` (`lecturas.ts`, sin tocarlas), con la sesión del atleta:
 * la base decide qué se ve (grupo, consentimiento, edad).
 *
 * Todo en PARALELO, sin cascada: la ficha del grupo (`leerMiGrupo`), sus
 * insignias, el feed y la meta salen a la vez; cuando contesta la ficha se
 * descarta lo que no le toca (sin grupo, sin compartir, menor). Un fallo se
 * devuelve como fallo, nunca como «no hay nada». Las RPC se llaman aquí y no
 * con `leerFeed`/`leerMeta` porque esas registran cada error, y quien no
 * tiene grupo dejaría dos errores en el registro en cada visita a «Hoy»: aquí
 * se registra solo lo que, sabiendo ya la ficha, es un fallo de verdad.
 *
 * Quién lo llama: `app/(app)/page.tsx` (insignia nueva y «Tu grupo») y
 * `app/(app)/calendario/dia/[date]/page.tsx` («El grupo hoy»).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { RPC_GRUPO, type FilaFeed, type FilaInsignia } from "@/lib/grupo-social/contrato";
import { leerMiGrupo } from "@/lib/grupo-social/lecturas";
import { filaDeMeta, filasDeFeed, lecturaDeError, type Lectura, type MetaLeida } from "@/lib/grupo-social/pantalla";
import {
  companerosDelDia,
  cursorDesdeElDia,
  diaConGrupo,
  insigniaReciente,
  lineasDelGrupo,
  veAlGrupo,
  type CompaneroDelDia,
  type InsigniaReciente,
} from "@/lib/grupo-social/en-hoy";

type Supa = Pick<SupabaseClient, "rpc" | "storage">;

/** Lo que se pide del feed para «Hoy»: de sobra para sacar tres líneas que no sean suyas. */
const FEED_PARA_HOY = 10;

/** El tope de la base por página (`grupo_feed`): un día de un grupo cabe de sobra. */
const FEED_DE_UN_DIA = 100;

/** Las insignias de todas sus fichas (sin id): se filtra por la del grupo al saberla. */
async function leerInsignias(supabase: Supa): Promise<Lectura<FilaInsignia[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.insigniasDe);
  if (error) return lecturaDeError(error);
  const filas = (Array.isArray(data) ? data : []).filter(
    (x): x is FilaInsignia => !!x && typeof x.clave === "string" && typeof x.ganada_en === "string",
  );
  return { estado: "ok", datos: filas };
}

/** Una página del feed SIN registrar el error (lo registra quien sabe si toca). */
async function feedSinRegistro(supabase: Supa, antes: string | null, limite: number): Promise<Lectura<FilaFeed[]>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.feed, { p_antes: antes, p_limite: limite });
  return error ? lecturaDeError(error) : { estado: "ok", datos: filasDeFeed(data) };
}

async function metaSinRegistro(supabase: Supa): Promise<Lectura<MetaLeida | null>> {
  const { data, error } = await supabase.rpc(RPC_GRUPO.metaSemana);
  return error ? lecturaDeError(error) : { estado: "ok", datos: filaDeMeta(data) };
}

/* ── «Hoy» ──────────────────────────────────────────────────────────────── */

export type ElGrupoEnHoy =
  /** Sin grupo, sin la migración o sin compartir: no se pinta nada. */
  | { estado: "nada" }
  | { estado: "fallo" }
  | {
      estado: "ok";
      /** La insignia nueva; `null` si no hay (o, si `insigniaFallo`, si no se pudo leer). */
      insignia: InsigniaReciente | null;
      insigniaFallo: boolean;
      /** `null` = no ve al grupo (no comparte o es menor): la tarjeta «Tu grupo» no sale. */
      grupo: {
        lineas: FilaFeed[];
        feedFallo: boolean;
        meta: MetaLeida | null;
        metaFallo: boolean;
      } | null;
    };

export async function leerElGrupoEnHoy(supabase: Supa, hoy: string): Promise<ElGrupoEnHoy> {
  const [grupo, insignias, feed, meta] = await Promise.all([
    leerMiGrupo(supabase),
    leerInsignias(supabase),
    feedSinRegistro(supabase, null, FEED_PARA_HOY),
    metaSinRegistro(supabase),
  ]);
  if (grupo.estado === "fallo") return { estado: "fallo" };
  if (grupo.estado !== "con_grupo") return { estado: "nada" };
  const a = grupo.ajustes;

  if (insignias.estado === "fallo") console.error("[hoy.grupo] grupo_insignias_de", insignias.mensaje);
  const insignia = insignias.estado === "ok" ? insigniaReciente(insignias.datos, a.athlete_id, hoy) : null;

  if (!veAlGrupo(a)) {
    return { estado: "ok", insignia, insigniaFallo: insignias.estado === "fallo", grupo: null };
  }
  // Compartiendo, la base no debería decir «reciprocidad»: si lo dice (cambió
  // en otra pestaña), la tarjeta se calla en vez de pintar un fallo.
  if (feed.estado === "reciprocidad" || feed.estado === "menor") {
    return { estado: "ok", insignia, insigniaFallo: insignias.estado === "fallo", grupo: null };
  }
  if (feed.estado === "fallo") console.error("[hoy.grupo] grupo_feed", feed.mensaje);
  if (meta.estado === "fallo") console.error("[hoy.grupo] grupo_meta_semana", meta.mensaje);
  return {
    estado: "ok",
    insignia,
    insigniaFallo: insignias.estado === "fallo",
    grupo: {
      lineas: feed.estado === "ok" ? lineasDelGrupo(feed.datos) : [],
      feedFallo: feed.estado === "fallo",
      meta: meta.estado === "ok" ? meta.datos : null,
      metaFallo: meta.estado === "fallo",
    },
  };
}

/* ── El detalle de un día ───────────────────────────────────────────────── */

export type ElGrupoEseDia =
  /** Sin grupo, sin compartir, menor, un día futuro o fuera del feed: nada. */
  | { estado: "nada" }
  | { estado: "fallo" }
  | { estado: "ok"; companeros: CompaneroDelDia[] };

export async function leerElGrupoEseDia(supabase: Supa, dia: string, hoy: string): Promise<ElGrupoEseDia> {
  if (!diaConGrupo(dia, hoy)) return { estado: "nada" };
  const [grupo, feed] = await Promise.all([
    leerMiGrupo(supabase),
    feedSinRegistro(supabase, cursorDesdeElDia(dia, hoy), FEED_DE_UN_DIA),
  ]);
  if (grupo.estado === "fallo") return { estado: "fallo" };
  if (grupo.estado !== "con_grupo" || !veAlGrupo(grupo.ajustes)) return { estado: "nada" };
  if (feed.estado === "fallo") {
    console.error("[dia.grupo] grupo_feed", feed.mensaje);
    return { estado: "fallo" };
  }
  if (feed.estado !== "ok") return { estado: "nada" };
  return { estado: "ok", companeros: companerosDelDia(feed.datos, dia) };
}
