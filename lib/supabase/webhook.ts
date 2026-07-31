import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

/**
 * Cliente Supabase del webhook de Strava.
 *
 * El webhook llega SIN sesión de atleta (Strava llama directo al servidor), así
 * que antes usaba `SUPABASE_SERVICE_ROLE_KEY`, una llave maestra que bypasea
 * RLS de TODAS las tablas de un proyecto compartido por dos apps. Demasiado
 * poder para un endpoint.
 *
 * Ahora usa la clave `anon` pública y toda la escritura pasa por las RPCs
 * `strava_webhook_*` (security definer). El permiso NO viene del rol —`anon` no
 * puede tocar `strava_connections` ni por asomo— sino de `STRAVA_WEBHOOK_DB_SECRET`,
 * que cada función valida por dentro antes de hacer nada.
 *
 * Ese secreto es la credencial de verdad, y está acotada a una capacidad:
 * si se filtra, expone ocho operaciones sobre datos de Strava, no la base
 * de datos entera.
 */
export function createWebhookClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.STRAVA_WEBHOOK_DB_SECRET;

  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL no configurado");
  if (!key) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY no configurado");
  if (!secret) {
    throw new Error(
      "STRAVA_WEBHOOK_DB_SECRET no configurado — el webhook no puede " +
        "autorizarse contra las RPCs strava_webhook_*",
    );
  }

  const supabase = createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return { supabase, secret };
}

/** Cliente + secreto que se pasa a los helpers del webhook. */
export type WebhookClient = ReturnType<typeof createWebhookClient>;
