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

/**
 * La dirección pública CONFIGURADA (`NEXT_PUBLIC_APP_URL`: `https://host[:puerto]`, o
 * `http://localhost[:puerto]` en local), sin barra final; null si falta o no tiene esa
 * forma. Para los enlaces que salen por CORREO a una dirección que escribió otro (el
 * aviso «ya está listo», migración 55): nunca de las cabeceras de la petición
 * (`X-Forwarded-Host`, `Origin`), que el que llama elige (batería del 3-dic, NX-10).
 * Sin ella, el llamador no manda nada.
 */
export function direccionConfigurada(env: Record<string, string | undefined> = process.env): string | null {
  const v = env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  return v && /^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*(?::\d{1,5})?|http:\/\/localhost(?::\d{1,5})?)$/i.test(v) ? v : null;
}
