import "server-only";

import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { Punto } from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";

import type { Exigencia } from "../exigencia";
import { calcularTramosDeZona } from "./calcular-zona";
import { celdaDe, hayAlturaEn, RADIO_ZONA_M } from "./celdas";
import { tramosParaLaSesion, type TramoEncontrado, type TramoGuardado } from "./zonas";

/**
 * Los tramos de la zona del atleta, desde `tramos_zonas` (migración
 * `20261026161154_tramos_zonas` en entrenos-online).
 *
 * Si la zona ya está calculada, se juzga y se devuelve al momento. Si no, se
 * RECLAMA (la función SQL es atómica: dos atletas a la vez no la calculan dos
 * veces) y se calcula en segundo plano con `after()`, que sigue corriendo
 * cuando la respuesta ya ha salido, hasta el `maxDuration` de la página (300 s,
 * en `app/(app)/donde-entrenar/page.tsx`). La pantalla pregunta otra vez cada
 * pocos segundos mientras dice «calculando».
 *
 * La posición del atleta no se guarda nunca: solo la clave de la celda.
 *
 * Lo llama `app/(app)/donde-entrenar/acciones-tramos.ts`.
 */

type SC = SupabaseClient<Database>;

export type ResultadoTramos =
  | { estado: "ok"; tramos: TramoEncontrado[] }
  /** Calculándose ahora mismo: volver a preguntar en unos segundos. */
  | { estado: "calculando" }
  /** Fuera de España: sin altura del MDT05 no hay forma de juzgar un tramo. */
  | { estado: "sin-cobertura" }
  | { estado: "error"; motivo: string };

export async function tramosDeLaZona(
  supabase: SC,
  atleta: Punto,
  exigencia: Exigencia,
): Promise<ResultadoTramos> {
  if (!hayAlturaEn(atleta)) return { estado: "sin-cobertura" };

  const { clave, centro } = celdaDe(atleta);

  const leida = await leerZona(supabase, clave);
  if (leida.estado === "error") return leida;
  if (leida.zona?.estado === "lista") {
    return { estado: "ok", tramos: tramosParaLaSesion(leida.zona.tramos, atleta, exigencia) };
  }
  if (leida.zona?.estado === "sin-cobertura") return { estado: "sin-cobertura" };

  // No existe, se está calculando o falló: se reclama. Si el cálculo anterior
  // se colgó o falló hace rato, la función SQL la libera y le toca a este.
  const { data: reclamo, error } = await supabase.rpc("tramos_zona_reclamar", {
    p_clave: clave,
    p_lat: centro.lat,
    p_lon: centro.lon,
    p_radio_m: RADIO_ZONA_M,
  });
  if (error) {
    console.error("[tramos] no se pudo reclamar la zona", clave, error.message);
    return { estado: "error", motivo: "No se ha podido preparar esta zona. Prueba en un rato." };
  }

  if (reclamo === "calcula") {
    after(() => calcularYGuardar(clave, centro));
    return { estado: "calculando" };
  }
  if (reclamo === "calculando") return { estado: "calculando" };
  if (reclamo === "sin-cobertura") return { estado: "sin-cobertura" };
  if (reclamo === "lista") {
    // Otro la terminó entre la lectura y el reclamo: se lee de nuevo.
    const otra = await leerZona(supabase, clave);
    if (otra.estado === "ok" && otra.zona?.estado === "lista") {
      return { estado: "ok", tramos: tramosParaLaSesion(otra.zona.tramos, atleta, exigencia) };
    }
  }

  return {
    estado: "error",
    motivo: leida.zona?.motivo
      ? `${leida.zona.motivo} Se volverá a intentar en un rato.`
      : "No se han podido calcular los tramos de esta zona. Se volverá a intentar en un rato.",
  };
}

type ZonaLeida = { estado: string; tramos: TramoGuardado[]; motivo: string | null };

async function leerZona(
  supabase: SC,
  clave: string,
): Promise<{ estado: "ok"; zona: ZonaLeida | null } | { estado: "error"; motivo: string }> {
  const { data, error } = await supabase
    .from("tramos_zonas")
    .select("estado, tramos, motivo")
    .eq("clave", clave)
    .maybeSingle();

  // Un fallo de lectura NO es «aún no hay tramos»: si se diera por vacía, se
  // reclamaría y recalcularía una zona que quizá ya está lista.
  if (error) {
    console.error("[tramos] no se pudo leer la zona", clave, error.message);
    return { estado: "error", motivo: "No se han podido cargar los tramos. Prueba en un rato." };
  }
  if (!data) return { estado: "ok", zona: null };
  return {
    estado: "ok",
    zona: {
      estado: data.estado,
      tramos: Array.isArray(data.tramos) ? (data.tramos as unknown as TramoGuardado[]) : [],
      motivo: data.motivo,
    },
  };
}

/**
 * Corre DESPUÉS de responder. Con su propio cliente: el de la petición sirve
 * (en una server action las cookies siguen leyéndose dentro de `after`), pero
 * así no depende de quién lo creó. Cualquier fallo acaba en `fallida`, nunca
 * en una zona colgada en `calculando` más allá de lo que la libera la SQL.
 */
async function calcularYGuardar(clave: string, centro: Punto): Promise<void> {
  const t0 = Date.now();
  let resultado: Awaited<ReturnType<typeof calcularTramosDeZona>>;
  try {
    resultado = await calcularTramosDeZona(centro, RADIO_ZONA_M);
  } catch (e) {
    resultado = { estado: "fallida", motivo: e instanceof Error ? e.message : "Fallo al calcular." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("tramos_zona_guardar", {
    p_clave: clave,
    p_estado: resultado.estado,
    p_tramos: (resultado.estado === "lista" ? resultado.tramos : []) as unknown as Database["public"]["Tables"]["tramos_zonas"]["Row"]["tramos"],
    p_motivo: resultado.estado === "fallida" ? resultado.motivo : "",
  });

  console.info(
    `[tramos] zona ${clave}: ${resultado.estado}` +
      (resultado.estado === "lista" ? ` (${resultado.tramos.length} tramos)` : ` — ${resultado.motivo}`) +
      ` en ${Math.round((Date.now() - t0) / 1000)} s` +
      (error ? ` · NO SE GUARDÓ: ${error.message}` : ""),
  );
}
