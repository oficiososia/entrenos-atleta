/**
 * Lo que trae un ENLACE DE CORREO de Supabase Auth al volver a la app
 * (`/auth/confirm`): la invitación del alta y la recuperación de contraseña.
 * PURO. Lo usa `app/auth/confirm/route.ts`.
 *
 * Tres formas, según la plantilla del correo:
 *   · `?token_hash=…&type=invite|recovery` — la recomendada (plantilla con
 *     `{{ .TokenHash }}`): el servidor la verifica con `verifyOtp`.
 *   · `?code=…` — la de la plantilla por defecto con PKCE (la recuperación
 *     pedida desde esta app): `exchangeCodeForSession`.
 *   · nada en la query — la plantilla por defecto de la invitación devuelve la
 *     sesión en el `#fragmento`, que no llega al servidor: se sigue a
 *     `/poner-contrasena` (el navegador conserva el fragmento al redirigir) y
 *     allí la recoge el cliente.
 */

export type TipoDeEnlace = "invite" | "recovery";

export type LecturaDelEnlace =
  | { forma: "token_hash"; tokenHash: string; tipo: TipoDeEnlace }
  | { forma: "code"; code: string }
  | { forma: "fragmento" };

export function leerEnlace(q: URLSearchParams): LecturaDelEnlace {
  const tokenHash = q.get("token_hash");
  const tipo = q.get("type");
  if (tokenHash && (tipo === "invite" || tipo === "recovery")) return { forma: "token_hash", tokenHash, tipo };
  const code = q.get("code");
  if (code) return { forma: "code", code };
  return { forma: "fragmento" };
}

/**
 * Solo rutas internas: `next=https://otro.sitio` o `//otro.sitio` no salen de la app.
 * Se RESUELVE como lo haría el navegador (M4 de la auditoría del 31-oct): el
 * parser de URL quita tabuladores y saltos de línea y lee `\` como `/`, así que
 * `/<TAB>/malo.test` acaba en `//malo.test`. Se compara el origen y se devuelve la
 * ruta ya normalizada, nunca el texto tal cual.
 */
export function destinoSeguro(next: string | null, porDefecto = "/poner-contrasena"): string {
  if (!next || !next.startsWith("/")) return porDefecto;
  const base = "https://nexo.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return porDefecto;
  }
  if (url.origin !== base) return porDefecto;
  const ruta = `${url.pathname}${url.search}${url.hash}`;
  return ruta.startsWith("//") ? porDefecto : ruta;
}
