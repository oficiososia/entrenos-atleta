// ESPEJO de entrenos-online/lib/supabase/client.ts — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
