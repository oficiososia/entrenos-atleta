import "server-only";

/**
 * El cliente de ADMINISTRACIÓN de Supabase (salta la RLS). Existe para UNA
 * cosa: crear la cuenta del atleta por invitación (`lib/altas/acceso-servidor.ts`,
 * desde `app/api/altas/acceso/route.ts`). Nada más debe usarlo: lo demás va
 * con la sesión (`./server.ts`) o por funciones SECURITY DEFINER.
 *
 * La clave es `SUPABASE_SERVICE_ROLE_KEY` (variable de entorno de Vercel, SIN
 * `NEXT_PUBLIC_`: nunca llega al navegador; y `server-only` hace fallar el
 * build si un componente de cliente importa este módulo). Sin la variable
 * devuelve `null` y quien llama responde «no se ha podido mandar el correo».
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function crearClienteAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) return null;
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
