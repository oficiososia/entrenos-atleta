// ESPEJO de entrenos-online/lib/auth.ts — adaptado: aquí se resuelve la fila de `athletes` (getCurrentAthlete, requireAthlete) y allí el `profiles` del entrenador; requireUser es el mismo. Aquí el atleta se resuelve con `getCurrentUserId` (getClaims, sin viaje al servidor de Auth; 14-nov-2026) y `getCurrentUser` sigue con getUser(); allí, desde la misma fecha, `getCurrentUser` sale del JWT verificado (getClaims) y `getCurrentUserId` es su id. Un arreglo aquí debe llevarse allí (y al revés).
import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Athlete = Database["public"]["Tables"]["athletes"]["Row"];

/**
 * Authenticated Supabase user, or null if no active session.
 *
 * Memoizado con `React.cache` para evitar múltiples llamadas a
 * `auth.getUser()` por request (layout + página + componentes server llaman
 * a esto varias veces). Cada llamada hace una RPC a Supabase Auth, así que
 * deduplicar nos ahorra fácil 100-300ms en el TTFB de cada navegación.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * El id del usuario autenticado, o null. A diferencia de `getCurrentUser`, NO
 * pregunta al servidor de Auth: `getClaims()` verifica la firma del JWT en
 * local con la clave pública del proyecto (ES256; el JWKS se cachea en memoria
 * del proceso) — un viaje de red menos en cada petición (14-nov-2026, carga).
 * El token ya lo ha refrescado el proxy (`lib/supabase/middleware.ts`).
 *
 * Basta para lo que solo necesita SABER QUIÉN es (resolver su fila de
 * `athletes`; la RLS sigue mandando en cada consulta). Quien necesita el
 * usuario completo y al día (correo, metadatos) sigue con `getCurrentUser`.
 * Si la verificación local falla por lo que sea, cae a `getCurrentUser`.
 */
export const getCurrentUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (!error && typeof data?.claims?.sub === "string") return data.claims.sub;
  if (!error && !data) return null;
  return (await getCurrentUser())?.id ?? null;
});

/**
 * Athlete row linked to the current user via `athletes.user_id`, or null if
 * there is no session or the user is not linked to an athlete.
 *
 * También memoizado para evitar consultas duplicadas a `athletes` cuando
 * tanto el layout como la página llaman a `requireAthlete`.
 */
export const getCurrentAthlete = cache(async (): Promise<Athlete | null> => {
  // Solo hace falta el id: `getCurrentUserId` lo saca del JWT sin viaje al
  // servidor de Auth (y está memoizado: layout y página lo comparten).
  const userId = await getCurrentUserId();
  if (!userId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athletes")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("[getCurrentAthlete]", error);
    return null;
  }
  return data;
});

/**
 * El id del atleta autenticado, o `null` si no se puede resolver.
 *
 * Existe SOLO para ESTRECHAR ÍNDICES en consultas que ya están protegidas por
 * RLS. Las tablas de actividades se indexan por `(athlete_id,
 * start_date_local desc)` y una consulta que no nombra `athlete_id` no puede
 * usarlo: se queda en recorrido completo, con la policy evaluándose fila a fila
 * sobre las actividades de TODOS los atletas. Nombrarlo no cambia qué filas se
 * devuelven (eso lo decide la policy, no el `where`), solo el plan.
 *
 * Por eso NUNCA lanza: si la sesión no se puede resolver, el llamador omite el
 * filtro y la consulta queda exactamente como estaba. Este valor no es una
 * guarda de seguridad y no debe usarse como tal.
 */
export async function currentAthleteIdOrNull(): Promise<string | null> {
  try {
    return (await getCurrentAthlete())?.id ?? null;
  } catch {
    return null;
  }
}

/** Requires an authenticated user, else redirects to /login. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Requires an authenticated user linked to an athlete row.
 * Redirects to /login when unauthenticated, or /sin-vincular when the account
 * is not yet attached to an athlete managed by a coach.
 */
export async function requireAthlete(): Promise<Athlete> {
  const athlete = await getCurrentAthlete();
  if (!athlete) {
    // Distingue entre "sin sesión" y "con sesión pero sin athlete vinculado".
    const userId = await getCurrentUserId();
    if (!userId) redirect("/login");
    redirect("/sin-vincular");
  }
  return athlete;
}
