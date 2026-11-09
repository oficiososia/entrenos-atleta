/**
 * TEMPORAL — «Mandar una mejora» (QUITAR-SUGERENCIAS.md). Lee y guarda en
 * `nexo_sugerencias` con la SESIÓN del atleta: la RLS limita a lo suyo y la
 * base pone quién, cuándo y el límite diario. Lo llaman la action y la página
 * de `app/(app)/ajustes/mejora/`.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { clasificarFallo, type FalloAlGuardar, type SugerenciaValida, type TipoDeSugerencia } from "./sugerencias";

export interface MiSugerencia {
  id: string;
  tipo: TipoDeSugerencia;
  texto: string;
  pantalla: string | null;
  createdAt: string;
}

export async function guardarSugerencia(
  supabase: SupabaseClient,
  athleteId: string,
  datos: SugerenciaValida,
): Promise<{ ok: true } | { ok: false; fallo: FalloAlGuardar }> {
  const { error } = await supabase.from("nexo_sugerencias").insert({
    athlete_id: athleteId,
    tipo: datos.tipo,
    texto: datos.texto,
    pantalla: datos.pantalla,
    user_agent: datos.userAgent,
  });
  if (error) {
    const fallo = clasificarFallo(error);
    if (fallo !== "limite") console.error("[sugerencias.guardar]", error.code, error.message);
    return { ok: false, fallo };
  }
  return { ok: true };
}

/** Las suyas, de la más nueva a la más vieja (las 50 últimas). `null` = no se ha podido leer. */
export async function leerMisSugerencias(supabase: SupabaseClient, athleteId: string): Promise<MiSugerencia[] | null> {
  const { data, error } = await supabase
    .from("nexo_sugerencias")
    .select("id, tipo, texto, pantalla, created_at")
    .eq("athlete_id", athleteId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (clasificarFallo(error) !== "sin_tabla") console.error("[sugerencias.leer]", error.code, error.message);
    return null;
  }
  return (data ?? []).map((f) => ({
    id: String(f.id),
    tipo: f.tipo === "idea" ? "idea" : "fallo",
    texto: String(f.texto ?? ""),
    pantalla: typeof f.pantalla === "string" ? f.pantalla : null,
    createdAt: String(f.created_at),
  }));
}
