"use server";

/**
 * La server action de «Mandar a mi reloj». Fina: coge el JWT de SU sesión
 * (cookies) y llama a `POST /api/atleta/publicar` de la app del entrenador
 * (`ENTRENADOR_APP_URL`), de servidor a servidor: el token no pasa por el
 * navegador y no hace falta CORS. Lo que se enseña, en `mandar-a-mi-reloj.ts`.
 *
 * Nunca lanza ni registra el token: un fallo es `{resultado: "error"}`.
 */

import { createClient } from "@/lib/supabase/server";
import { leerRespuesta, urlDePublicar, type RespuestaMandar } from "@/lib/intervals-icu/mandar-a-mi-reloj";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** La app del entrenador; en producción la de siempre si no se configura otra. */
function baseDelEntrenador(): string {
  return process.env.ENTRENADOR_APP_URL?.trim() || "https://entrenos-online.vercel.app";
}

export async function mandarAMiReloj(desde: string, hasta: string): Promise<RespuestaMandar> {
  if (!ISO.test(desde) || !ISO.test(hasta)) return { resultado: "error" };

  const supabase = await createClient();
  // getUser valida la sesión contra Auth (y la refresca); getSession da el JWT.
  const { data: usuario } = await supabase.auth.getUser();
  if (!usuario.user) return { resultado: "error" };
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) return { resultado: "error" };

  try {
    const r = await fetch(urlDePublicar(baseDelEntrenador()), {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
      body: JSON.stringify({ desde, hasta }),
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
    const cuerpo: unknown = await r.json().catch(() => null);
    if (r.status === 429) return { ...leerRespuesta(cuerpo), resultado: "limitado" };
    if (!r.ok) {
      console.error("[mandarAMiReloj] la app del entrenador respondió", r.status);
      return { resultado: "error" };
    }
    return leerRespuesta(cuerpo);
  } catch (e) {
    console.error("[mandarAMiReloj] red", e instanceof Error ? e.name : "desconocido");
    return { resultado: "error" };
  }
}
