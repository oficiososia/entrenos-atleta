import "server-only";

import { headers } from "next/headers";

/**
 * La dirección pública de la app (`https://…`, sin barra final): la de
 * `NEXT_PUBLIC_APP_URL` si está puesta; si no, la de la petición (en Vercel,
 * `x-forwarded-host`). La usan los enlaces de los correos de recuperar
 * contraseña (`app/(auth)/actions.ts`) y la pantalla «Ya tienes acceso»
 * (`app/poner-contrasena/listo`), que se la enseña al atleta para que la guarde.
 */
export async function direccionPublica(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || `${proto}://${host}`;
}
