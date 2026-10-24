"use server";

/**
 * «Poner mi contraseña» de `/auth/enlace`: gasta el token del enlace de
 * acceso (`verifyOtp`, abre la sesión) y sigue a `/poner-contrasena`. Si ya
 * no vale (usado, caducado o sustituido por otro más nuevo), a la misma
 * página, que lo dice. Nada del token a los logs.
 */

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { leerEnlace } from "@/lib/supabase/enlace-de-correo";

export async function entrarConElEnlaceAction(formData: FormData): Promise<void> {
  const q = new URLSearchParams();
  q.set("token_hash", String(formData.get("token_hash") ?? ""));
  q.set("type", String(formData.get("type") ?? ""));
  const enlace = leerEnlace(q);
  if (enlace.forma !== "token_hash") redirect("/poner-contrasena?enlace=caducado");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: enlace.tokenHash, type: enlace.tipo });
  if (error) {
    console.warn("[auth.enlace]", error.code ?? error.status ?? "error");
    redirect("/poner-contrasena?enlace=caducado");
  }
  redirect("/poner-contrasena");
}
