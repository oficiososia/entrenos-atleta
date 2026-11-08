"use server";

/**
 * Las acciones del ALTA SIN CUENTA (`/alta` y `/alta/<código>`): ir al
 * cuestionario con el código tecleado y enviarlo. Sin sesión: el cliente de
 * Supabase va como `anon` y solo puede llamar a las dos funciones del alta.
 * La lógica, en `lib/altas/enviar.ts`.
 */

import { redirect } from "next/navigation";

import { codigoTecleado, normalizarCodigo } from "@/lib/altas/codigo";
import { enviarAlta, estadoDelCodigo, type ResultadoDelEnvio } from "@/lib/altas/enviar";
import { createClient } from "@/lib/supabase/server";

export async function irAlCodigo(formData: FormData): Promise<void> {
  const crudo = String(formData.get("codigo") ?? "");
  const codigo = normalizarCodigo(crudo);
  if (!codigo) redirect("/alta");
  // Un código que no existe se queda en /alta con lo que escribió y un aviso útil;
  // caducado, usado o revocado sí van a su pantalla, que explica cada caso.
  const supabase = await createClient();
  if ((await estadoDelCodigo(supabase, codigo)) === "no_existe") {
    redirect(`/alta?${new URLSearchParams({ codigo: codigoTecleado(crudo), error: "no_existe" })}`);
  }
  redirect(`/alta/${codigo}`);
}

export async function enviarAltaAction(entrada: unknown): Promise<ResultadoDelEnvio> {
  const supabase = await createClient();
  return enviarAlta(supabase, entrada);
}
