"use server";

/**
 * Poner la contraseña con la sesión que abrió el enlace del correo
 * (invitación del alta o recuperación). La llama `formulario.tsx`.
 */

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function ponerContrasenaAction(_: unknown, formData: FormData): Promise<{ error?: string }> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Al menos 8 caracteres." };
  if (password.length > 72) return { error: "Como mucho 72 caracteres." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "El enlace ha caducado. Pide otro." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Esa ya es tu contraseña. Elige otra o entra con ella." };
    if (error.code === "weak_password") return { error: "Elige una contraseña más difícil." };
    console.error("[ponerContrasena]", error.code ?? error.message);
    return { error: "No se ha podido guardar. Inténtalo de nuevo." };
  }
  // A «Ya tienes acceso»: dónde está la app y con qué se entra (ver `listo/page.tsx`).
  redirect("/poner-contrasena/listo");
}
