"use server";

import { direccionParaCorreos } from "@/lib/direccion-publica";
import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { mensajeDeLogin } from "@/lib/supabase/mensaje-de-login";
import { LIMITE_CONTRASENA, LIMITE_EMAIL } from "@/lib/athlete/limites";

export async function loginAction(_: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { error: "Email y contraseña son obligatorios.", email };
  }
  // Los topes del formulario, también aquí: el `maxLength` del cliente se salta.
  if (email.length > LIMITE_EMAIL || password.length > LIMITE_CONTRASENA) {
    return { error: "Email o contraseña incorrectos.", email: email.slice(0, LIMITE_EMAIL) };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // El email vuelve para que el formulario no lo borre (React lo vacía al enviar).
  if (error) return { error: mensajeDeLogin(error), email };
  redirect("/");
}

/**
 * «He olvidado mi contraseña»: Auth manda el correo de recuperación, que vuelve
 * por `/auth/confirm` a `/poner-contrasena`. La respuesta es la misma haya o no
 * cuenta con ese correo (no se puede averiguar quién es atleta). Con el alta
 * pública cerrada, nadie crea aquí su cuenta: la crea el servidor al verificar
 * el entrenador su alta (Edge Function `acceso-atleta`, en
 * `entrenos-online/supabase/functions/acceso-atleta/`).
 *
 * Con el flujo IMPLÍCITO y no PKCE: el correo se abre en el navegador del
 * móvil y la petición puede salir de la app instalada, que en iOS no comparte
 * cookies con él; con PKCE el enlace exigiría el verificador guardado en la
 * app y diría «caducado». Así la sesión vuelve en el fragmento del enlace y la
 * recoge `/poner-contrasena` (`lib/supabase/enlace-de-correo.ts`).
 */
export async function recuperarAction(_: unknown, formData: FormData): Promise<{ error?: string; enviado?: boolean }> {
  const email = String(formData.get("email") ?? "").trim();
  if (email.length > LIMITE_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Escribe tu email." };
  // El enlace del correo NUNCA sale de `Host`/`X-Forwarded-Host` (auditoría
  // 13-dic): sin dirección configurada, no se manda.
  const base = direccionParaCorreos();
  if (!base) {
    console.error("[recuperar] falta NEXT_PUBLIC_APP_URL: no se manda el correo");
    return { error: "Ahora mismo no podemos enviar el correo. Avisa a tu entrenador." };
  }
  const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${base}/auth/confirm` });
  if (error && error.status === 429) return { error: "Espera un poco antes de pedir otro." };
  if (error) console.error("[recuperar]", error.code ?? error.message);
  return { enviado: true };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
