import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

/**
 * Cliente Supabase con SERVICE ROLE — bypasea RLS. SOLO server-side.
 * Usar exclusivamente en endpoints que no tienen sesión de atleta (ej. webhook
 * de Strava que llega sin auth). Nunca exponer al cliente.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL no configurado");
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY no configurado — requerido para el webhook",
    );
  }
  return createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
