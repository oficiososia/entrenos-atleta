// ESPEJO de entrenos-online/lib/intervals/oauth.ts — adaptado: aquí vive el OAuth de verdad (authorize, callback, canje del code); allí solo el trámite del alta y la ruta de vuelta. Un arreglo aquí debe llevarse allí (y al revés).
import "server-only";

/**
 * OAuth 2.0 con intervals.icu — el atleta autoriza a esta app.
 *
 * Vive AQUÍ y no en la app del entrenador porque la cuenta de intervals.icu es
 * del atleta: es él quien tiene que iniciar sesión allí y dar el permiso. Mismo
 * reparto que Strava (`lib/strava/oauth.ts`), y por el mismo motivo.
 *
 * QUÉ SUSTITUYE. Hasta ahora la conexión era una LISTA DE INSTRUCCIONES: crea
 * una cuenta, acepta a tu entrenador como «coach», activa «Upload planned
 * workouts» y pásale tu ID. Cuatro pasos manuales fuera de la app, ninguno
 * verificable, y el fallo más común —no aceptar como coach— se manifestaba en
 * la app del entrenador como un 403 sin explicación. Con OAuth, el permiso lo
 * da el atleta de una vez, el ID llega solo y se puede COMPROBAR.
 *
 * DOS COSAS SUYAS QUE CONDICIONAN EL DISEÑO:
 *  1. **El alta de la app no es self-service**: se pide por correo a su autor y
 *     hasta que contesta no hay `client_id`. Sin él, esto queda apagado y la
 *     interfaz enseña los pasos manuales de siempre.
 *  2. **No hay refresh token.** Solo emiten access token, y volver a
 *     autenticarse desde otro sitio reemplaza el anterior. Un 401 significa
 *     "vuelve a conectar", nunca "renueva por detrás": no hay nada que renovar.
 */

import { ICU_OAUTH_SCOPES, scopeParam } from "@/lib/intervals-icu/auth";

export const ICU_AUTHORIZE_URL = "https://intervals.icu/oauth/authorize";
/** Ojo: el token NO cuelga de `/api/v1/`, sino de `/api/oauth/token`. */
export const ICU_TOKEN_URL = "https://intervals.icu/api/oauth/token";

/** Ruta de vuelta. Es la que hay declarada en el alta: no cambiarla a la ligera. */
export const ICU_CALLBACK_PATH = "/api/intervals-icu/callback";

export interface IcuOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** URL pública de esta app. Misma función que usa el OAuth de Strava. */
export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "http://localhost:3000"
  );
}

export function callbackUrl(): string {
  return `${appUrl()}${ICU_CALLBACK_PATH}`;
}

/**
 * Configuración, o `null` si todavía no hay alta. Que devuelva `null` no es un
 * error: es el estado normal hasta que intervals.icu conteste al correo.
 */
export function icuOAuthConfig(): IcuOAuthConfig | null {
  const clientId = process.env.INTERVALS_ICU_CLIENT_ID?.trim();
  const clientSecret = process.env.INTERVALS_ICU_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: callbackUrl() };
}

/** ¿Se le puede enseñar al atleta el botón de conectar? */
export function icuOAuthDisponible(): boolean {
  return icuOAuthConfig() !== null;
}

/** URL a la que se manda al atleta para que autorice. */
export function buildAuthorizeUrl(input: {
  config: IcuOAuthConfig;
  state: string;
  scopes?: readonly string[];
}): string {
  const { config, state, scopes = ICU_OAUTH_SCOPES } = input;
  const url = new URL(ICU_AUTHORIZE_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scopeParam(scopes));
  url.searchParams.set("state", state);
  return url.toString();
}

export type IcuTokenResult =
  | { ok: true; accessToken: string; scope: string }
  | { ok: false; message: string };

/**
 * Cambia el `code` de la vuelta por un token.
 *
 * La respuesta se lee DEFENSIVAMENTE: lo único que se da por seguro es
 * `access_token`. El id del atleta no se saca de aquí sino preguntándoselo a su
 * API con el token recién obtenido (`fetchIcuAthleteIdForToken`), que es la
 * fuente que no puede equivocarse.
 */
export async function exchangeCodeForToken(input: {
  code: string;
  config: IcuOAuthConfig;
  fetchImpl?: typeof fetch;
}): Promise<IcuTokenResult> {
  const { code, config, fetchImpl = fetch } = input;

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
  });

  let response: Response;
  try {
    response = await fetchImpl(ICU_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
      cache: "no-store",
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `No se pudo contactar con intervals.icu. ${detail}`.trim() };
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    return {
      ok: false,
      message: `intervals.icu rechazó la autorización (${response.status}). ${text.slice(0, 200)}`.trim(),
    };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { ok: false, message: "intervals.icu devolvió algo que no es JSON." };
  }

  const data = (json ?? {}) as Record<string, unknown>;
  const accessToken = typeof data.access_token === "string" ? data.access_token : null;
  if (!accessToken) {
    return { ok: false, message: "La respuesta de intervals.icu no trae token." };
  }

  return {
    ok: true,
    accessToken,
    scope: typeof data.scope === "string" ? data.scope : scopeParam(),
  };
}

/**
 * Id del atleta dueño del token. `athlete/0` significa "quien sea el del
 * token", así que esto responde "¿de quién es este permiso?" sin adivinar.
 */
export async function fetchIcuAthleteIdForToken(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const response = await fetchImpl("https://intervals.icu/api/v1/athlete/0/profile", {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) {
      console.warn("[icu.oauth] perfil del token", response.status);
      return null;
    }
    const json = (await response.json()) as { athlete?: { id?: unknown }; id?: unknown };
    const id = json?.athlete?.id ?? json?.id;
    return typeof id === "string" ? id : typeof id === "number" ? String(id) : null;
  } catch (e) {
    // `null` = «no se ha podido saber de quién es», que el llamador ya trata
    // como fallo del alta. Lo que faltaba era el rastro.
    console.warn("[icu.oauth] perfil del token", e);
    return null;
  }
}
