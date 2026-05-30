import "server-only";

export const STRAVA_AUTHORIZE_URL = "https://www.strava.com/oauth/authorize";
export const STRAVA_TOKEN_URL = "https://www.strava.com/api/v3/oauth/token";
export const STRAVA_API_BASE = "https://www.strava.com/api/v3";

/**
 * Scopes que pedimos. `activity:read_all` da acceso a actividades privadas;
 * añadimos `read` para datos basicos del atleta.
 */
export const STRAVA_SCOPES = "read,activity:read_all";

export interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch seconds
  expires_in: number;
  token_type: "Bearer";
  athlete?: { id: number; firstname?: string; lastname?: string };
}

function clientId(): string {
  const v = process.env.STRAVA_CLIENT_ID;
  if (!v) throw new Error("STRAVA_CLIENT_ID no configurado");
  return v;
}
function clientSecret(): string {
  const v = process.env.STRAVA_CLIENT_SECRET;
  if (!v) throw new Error("STRAVA_CLIENT_SECRET no configurado");
  return v;
}

export function appUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    "http://localhost:3000"
  );
}

export function callbackUrl(): string {
  return `${appUrl()}/api/strava/callback`;
}

export function buildAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: callbackUrl(),
    response_type: "code",
    approval_prompt: "auto",
    scope: STRAVA_SCOPES,
    state,
  });
  return `${STRAVA_AUTHORIZE_URL}?${params.toString()}`;
}

/** Intercambia el `code` del callback por tokens. */
export async function exchangeCode(code: string): Promise<StravaTokenResponse> {
  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      code,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Strava token exchange falló: ${res.status} ${txt}`);
  }
  return (await res.json()) as StravaTokenResponse;
}

/** Renueva un access_token usando el refresh_token. */
export async function refreshToken(
  refresh_token: string,
): Promise<StravaTokenResponse> {
  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      grant_type: "refresh_token",
      refresh_token,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Strava refresh falló: ${res.status} ${txt}`);
  }
  return (await res.json()) as StravaTokenResponse;
}
