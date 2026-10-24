import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { UUID } from "@/lib/altas/acceso";
import { enviarAcceso, type ClienteAdmin, type ClienteSesion } from "@/lib/altas/acceso-servidor";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/**
 * POST /api/altas/acceso — la app del ENTRENADOR la llama (de servidor a
 * servidor) justo después de «Crear atleta» o «Completar ficha», con el token
 * de la sesión del entrenador en `Authorization: Bearer …` y
 * `{ athleteId, email }`. Aquí, y no en la app del entrenador, vive la clave
 * de administración (`lib/supabase/admin.ts`): allí está prohibida en runtime
 * (`entrenos-online/lib/supabase/no-service-role-in-runtime.test.ts`).
 *
 * Todo lo que se lee va con la sesión del entrenador (RLS); lo único que hace
 * la clave es invitar. Responde el `Desenlace` de `lib/altas/acceso.ts`.
 */
export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "sin_sesion" }, { status: 401 });

  const cuerpo = (await request.json().catch(() => null)) as { athleteId?: unknown; email?: unknown } | null;
  const athleteId = typeof cuerpo?.athleteId === "string" ? cuerpo.athleteId : "";
  const email = typeof cuerpo?.email === "string" ? cuerpo.email.slice(0, 200) : "";
  if (!UUID.test(athleteId) || !email) return NextResponse.json({ error: "datos_no_validos" }, { status: 400 });

  const sesion = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await sesion.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "sin_sesion" }, { status: 401 });

  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || request.nextUrl.origin;
  const desenlace = await enviarAcceso({
    sesion: sesion as unknown as ClienteSesion,
    admin: crearClienteAdmin() as unknown as ClienteAdmin | null,
    coachId: data.user.id,
    athleteId,
    emailConfirmado: email,
    redirectTo: `${base}/auth/confirm`,
  });
  return NextResponse.json(desenlace);
}
