// ESPEJO de entrenos-online/lib/auth.ts — adaptado: aquí se resuelve la fila de `athletes` (getCurrentAthlete, requireAthlete) y allí el `profiles` del entrenador; requireUser es el mismo. Aquí el atleta se resuelve con `getCurrentUserId` (getClaims, sin viaje al servidor de Auth; 14-nov-2026) y `getCurrentUser` sigue con getUser(); allí, desde la misma fecha, `getCurrentUser` sale del JWT verificado (getClaims) y `getCurrentUserId` es su id. Un arreglo aquí debe llevarse allí (y al revés).
import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

/**
 * La ficha del atleta SIN `coach_notes`: son las notas privadas de su entrenador
 * (viven en `athlete_coach_notes`, que su sesión no lee; la columna está en
 * retirada). Ni las pantallas ni «Descargar mis datos» las tienen.
 */
export type Athlete = Omit<Database["public"]["Tables"]["athletes"]["Row"], "coach_notes">;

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
 * La lectura de la fila del atleta, diciendo CUÁL de las cuatro cosas ha
 * pasado. `getCurrentAthlete` las junta todas en `null` (así lo esperan sus
 * llamadores); `requireAthlete` no puede: un corte de la base no es «tu cuenta
 * no está vinculada» (26-dic-2026).
 */
type LecturaDelAtleta =
  | { estado: "ok"; athlete: Athlete }
  | { estado: "sin-sesion" }
  /** Hay sesión y la base contesta que no tiene ficha. */
  | { estado: "sin-ficha" }
  /** La lectura falló: no se sabe si tiene ficha. */
  | { estado: "fallo"; mensaje: string };

/**
 * La ÚNICA lectura de `athletes` de la petición, memoizada con `React.cache`:
 * layout, página y componentes la comparten.
 */
const leerAtletaDeLaSesion = cache(async (): Promise<LecturaDelAtleta> => {
  // Solo hace falta el id: `getCurrentUserId` lo saca del JWT sin viaje al
  // servidor de Auth (y está memoizado: layout y página lo comparten).
  const userId = await getCurrentUserId();
  if (!userId) return { estado: "sin-sesion" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athletes")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("[getCurrentAthlete]", error);
    return { estado: "fallo", mensaje: error.message };
  }
  if (!data) return { estado: "sin-ficha" };
  const { coach_notes: _notasDelEntrenador, ...athlete } = data;
  void _notasDelEntrenador;
  return { estado: "ok", athlete };
});

/**
 * Athlete row linked to the current user via `athletes.user_id`, or null if
 * there is no session or the user is not linked to an athlete. También `null`
 * si la lectura FALLA (queda en el log): quien necesite distinguirlo usa
 * `requireAthlete`.
 */
export async function getCurrentAthlete(): Promise<Athlete | null> {
  const lectura = await leerAtletaDeLaSesion();
  return lectura.estado === "ok" ? lectura.athlete : null;
}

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
 *
 * LANZA un error si la lectura de su ficha falla (26-dic-2026): antes un corte
 * de la base acababa en /sin-vincular, que le dice que su cuenta no está
 * vinculada y que escriba a su entrenador. Ahora sale la pantalla de error,
 * con «Reintentar».
 */
export async function requireAthlete(): Promise<Athlete> {
  const lectura = await leerAtletaDeLaSesion();
  if (lectura.estado === "ok") return lectura.athlete;
  if (lectura.estado === "sin-sesion") redirect("/login");
  if (lectura.estado === "sin-ficha") redirect("/sin-vincular");
  throw new Error(`No se ha podido leer la ficha del atleta: ${lectura.mensaje}`);
}
