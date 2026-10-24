import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { destinoSeguro, leerEnlace } from "@/lib/supabase/enlace-de-correo";

/**
 * GET /auth/confirm — adonde vuelven los correos de Supabase Auth (la
 * invitación del alta y «He olvidado mi contraseña»). Abre la sesión con lo
 * que traiga el enlace (`lib/supabase/enlace-de-correo.ts`) y sigue a
 * `/poner-contrasena`. Si el enlace ya no vale, a la misma página, que lo dice
 * y ofrece pedir otro.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const destino = destinoSeguro(q.get("next"));
  const a = (ruta: string) => NextResponse.redirect(new URL(ruta, request.nextUrl.origin));

  const enlace = leerEnlace(q);
  if (enlace.forma === "fragmento") return a(destino);

  const supabase = await createClient();
  const { error } =
    enlace.forma === "token_hash"
      ? await supabase.auth.verifyOtp({ token_hash: enlace.tokenHash, type: enlace.tipo })
      : await supabase.auth.exchangeCodeForSession(enlace.code);
  if (error) {
    console.warn("[auth.confirm]", enlace.forma, error.code ?? error.message);
    return a(`${destino}?enlace=caducado`);
  }
  return a(destino);
}
