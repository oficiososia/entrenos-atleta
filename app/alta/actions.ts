"use server";

/**
 * Las acciones del ALTA SIN CUENTA (`/alta` y `/alta/<código>`): ir al
 * cuestionario con el código tecleado y enviarlo. Sin sesión: el cliente de
 * Supabase va como `anon` y solo puede llamar a las dos funciones del alta.
 * La lógica, en `lib/altas/enviar.ts`.
 */

import { redirect } from "next/navigation";

import { enviarAlta, type ResultadoDelEnvio } from "@/lib/altas/enviar";
import { createClient } from "@/lib/supabase/server";

export async function irAlCodigo(formData: FormData): Promise<void> {
  const codigo = String(formData.get("codigo") ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 32);
  redirect(codigo ? `/alta/${codigo}` : "/alta");
}

export async function enviarAltaAction(entrada: unknown): Promise<ResultadoDelEnvio> {
  const supabase = await createClient();
  return enviarAlta(supabase, entrada);
}
