/**
 * LOS CONSENTIMIENTOS DEL ATLETA, DESDE NEXO: leerlos, darlos y retirarlos
 * con SU sesión (la RLS de `consentimientos` solo le deja ver los suyos y
 * AÑADIR filas a su ficha; la fecha y quién los pone la base). Migración
 * 20261110100000_consentimientos.sql de entrenos-online.
 *
 * Lo llaman `app/(app)/layout.tsx` (¿hay que pedir algo al entrar?),
 * `app/consentimientos/` (la pantalla que lo pide) y
 * `app/(app)/ajustes/privacidad/` (ver, dar y retirar). Los textos y la regla
 * de qué falta, en `./textos.ts` (espejo de la app del entrenador).
 */
import "server-only";

import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

import { EDAD_MINIMA_SIN_TUTOR, edadEn } from "@/lib/altas/cuestionario";

import {
  TIPOS_DE_CONSENTIMIENTO,
  VERSIONES,
  estadoDeConsentimientos,
  obligatoriosQueFaltan,
  textoDe,
  type EstadoDeConsentimientos,
  type TipoDeConsentimiento,
} from "./textos";

/** `sin_tabla` = la migración aún no está aplicada; `error` = cualquier otro fallo. */
export type LecturaDeConsentimientos =
  | { ok: true; estado: EstadoDeConsentimientos }
  | { ok: false; fallo: "sin_tabla" | "error" };

const SIN_TABLA = new Set(["42P01", "PGRST205", "PGRST204"]);

export async function leerMisConsentimientos(supabase: SupabaseClient, athleteId: string): Promise<LecturaDeConsentimientos> {
  const { data, error } = await supabase
    .from("consentimientos_vigentes")
    .select("tipo, otorgado, version, en")
    .eq("athlete_id", athleteId);
  if (error) {
    const sinTabla = SIN_TABLA.has(String(error.code ?? ""));
    if (!sinTabla) console.error("[consentimientos.mis]", error.code, error.message);
    return { ok: false, fallo: sinTabla ? "sin_tabla" : "error" };
  }
  return {
    ok: true,
    estado: estadoDeConsentimientos(
      ((data ?? []) as Array<Record<string, unknown>>).map((f) => ({
        tipo: String(f.tipo),
        otorgado: f.otorgado === true,
        version: String(f.version ?? ""),
        en: String(f.en ?? ""),
      })),
    ),
  };
}

/**
 * La misma lectura, UNA vez por petición (`React.cache`, por atleta): el layout
 * de (app) la hace en cada pantalla y Ajustes la vuelve a necesitar para su
 * fila de permisos; con esto, una sola consulta (14-nov-2026, carga).
 */
export const leerMisConsentimientosDeLaPeticion = cache(
  async (athleteId: string): Promise<LecturaDeConsentimientos> =>
    leerMisConsentimientos(await createClient(), athleteId),
);

/**
 * ¿Hay que pararle al entrar? Solo si consta que le FALTA un obligatorio.
 * Si no se ha podido leer (sin migración, sin red), no se le bloquea la app:
 * la IA del entrenador ya falla cerrado sin su consentimiento demostrable.
 */
export function hayQuePedirAlEntrar(lectura: LecturaDeConsentimientos): boolean {
  return lectura.ok && obligatoriosQueFaltan(lectura.estado).length > 0;
}

/** Con tutor si tiene menos de 14 años (los textos van en boca de su madre, padre o tutor). */
export function conTutor(birthdate: string | null | undefined, hoyIso: string): boolean {
  return typeof birthdate === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(birthdate) && edadEn(birthdate, hoyIso) < EDAD_MINIMA_SIN_TUTOR;
}

export type OrigenEnNexo = "nexo" | "ajustes";

/**
 * Da o retira uno: una fila NUEVA con la versión y el texto vigentes (nunca
 * se reescribe la anterior: la prueba es la historia entera).
 */
export async function registrarConsentimiento(
  supabase: SupabaseClient,
  athleteId: string,
  cambio: { tipo: TipoDeConsentimiento; otorgado: boolean; origen: OrigenEnNexo; conTutor: boolean },
): Promise<{ ok: true } | { ok: false }> {
  const { error } = await supabase.from("consentimientos").insert({
    athlete_id: athleteId,
    tipo: cambio.tipo,
    version: VERSIONES[cambio.tipo],
    otorgado: cambio.otorgado,
    texto: textoDe(cambio.tipo, cambio.conTutor),
    origen: cambio.origen,
  });
  if (error) {
    console.error("[consentimientos.registrar]", error.code, error.message);
    return { ok: false };
  }
  return { ok: true };
}

/** Valida lo que llega de un formulario: un tipo conocido y un sí/no. */
export function leerCambio(tipo: unknown, otorgado: unknown): { tipo: TipoDeConsentimiento; otorgado: boolean } | null {
  if (typeof tipo !== "string" || !(TIPOS_DE_CONSENTIMIENTO as readonly string[]).includes(tipo)) return null;
  if (otorgado !== "si" && otorgado !== "no") return null;
  return { tipo: tipo as TipoDeConsentimiento, otorgado: otorgado === "si" };
}
