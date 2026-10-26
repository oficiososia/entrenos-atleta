// ESPEJO de entrenos-online/lib/supabase/server.ts — adaptado: sin el medidor opcional `fetchConTiempos` (PERF_SUPABASE) del entrenador, que aquí no existe; el resto es igual. Un arreglo aquí debe llevarse allí (y al revés).
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll called from a Server Component — session refresh is
            // handled by middleware, so this can be safely ignored.
          }
        },
      },
    },
  );
}
