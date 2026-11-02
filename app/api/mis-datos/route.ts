/**
 * GET /api/mis-datos — «Descargar mis datos» (RGPD arts. 15 y 20): un JSON con
 * lo que la base guarda del atleta que pide, como descarga. Con su sesión y su
 * RLS; sin sesión, 401. Fino a propósito: qué entra lo decide
 * `lib/rgpd/mis-datos.ts` y lo lee `lib/rgpd/mis-datos-queries.ts`.
 */
import { NextResponse } from "next/server";

import { getCurrentAthlete, getCurrentUser } from "@/lib/auth";
import { leerMisDatos } from "@/lib/rgpd/mis-datos-queries";
import { nombreDelFichero } from "@/lib/rgpd/mis-datos";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function GET(): Promise<Response> {
  const [user, athlete] = await Promise.all([getCurrentUser(), getCurrentAthlete()]);
  if (!user || !athlete) {
    return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  }

  const ahora = new Date();
  const datos = await leerMisDatos(await createClient(), athlete, user, ahora);
  return new Response(JSON.stringify(datos, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreDelFichero(ahora)}"`,
      "Cache-Control": "no-store",
    },
  });
}
