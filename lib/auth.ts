import "server-only";

import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Athlete = Database["public"]["Tables"]["athletes"]["Row"];

/** Authenticated Supabase user, or null if no active session. */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/**
 * Athlete row linked to the current user via `athletes.user_id`, or null if
 * there is no session or the user is not linked to an athlete.
 */
export async function getCurrentAthlete(): Promise<Athlete | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("athletes")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[getCurrentAthlete]", error);
    return null;
  }
  return data;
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
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const athlete = await getCurrentAthlete();
  if (!athlete) redirect("/sin-vincular");
  return athlete;
}
