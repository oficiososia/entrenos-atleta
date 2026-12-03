import "server-only";

/**
 * app-del-entrenador.ts — llamar a una ruta `/api/atleta/...` de la app del
 * ENTRENADOR (`entrenos-online`, `ENTRENADOR_APP_URL`) con el JWT de la sesión
 * del atleta, de servidor a servidor: el token no pasa por el navegador y no
 * hace falta CORS. Allí la puerta es `lib/publish/ruta-del-atleta.ts`.
 *
 * Lo usan las server actions de «Mandar a mi reloj»
 * (`mandar-a-mi-reloj-actions.ts`) y de «¿le llega a mi reloj?»
 * (`reloj-del-atleta-actions.ts`). Nunca lanza ni registra el token.
 */

import { createClient } from "@/lib/supabase/server";
import { urlDeLaRutaDelAtleta } from "@/lib/intervals-icu/reloj-del-atleta";

/** La app del entrenador; en producción la de siempre si no se configura otra. */
export function baseDelEntrenador(): string {
  return process.env.ENTRENADOR_APP_URL?.trim() || "https://entrenos-online.vercel.app";
}

/** `null` = sin sesión o fallo de red; si no, el código y el cuerpo (o `null` si no era JSON). */
export async function llamarAlEntrenador(
  ruta: string,
  cuerpo: unknown,
  timeoutMs: number,
): Promise<{ status: number; cuerpo: unknown } | null> {
  const supabase = await createClient();
  // getUser valida la sesión contra Auth (y la refresca); getSession da el JWT.
  const { data: usuario } = await supabase.auth.getUser();
  if (!usuario.user) return null;
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) return null;

  try {
    const r = await fetch(urlDeLaRutaDelAtleta(baseDelEntrenador(), ruta), {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  } catch (e) {
    console.error(`[app-del-entrenador] ${ruta}: red`, e instanceof Error ? e.name : "desconocido");
    return null;
  }
}
