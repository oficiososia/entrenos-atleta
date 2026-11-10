/**
 * GET /api/mis-datos — «Descargar mis datos» (RGPD arts. 15 y 20): un JSON con
 * lo que la base guarda del atleta que pide, como descarga. Con su sesión y su
 * RLS; sin sesión, 401. Fino a propósito: qué entra lo decide
 * `lib/rgpd/mis-datos.ts` y lo lee `lib/rgpd/mis-datos-queries.ts`.
 *
 * En STREAMING: se escribe sección a sección mientras se lee, página a página,
 * sin juntar el histórico (series con GPS incluidas) en memoria.
 */
import { NextResponse } from "next/server";

import { getCurrentAthlete, getCurrentUser } from "@/lib/auth";
import { fuenteDeMisDatos } from "@/lib/rgpd/mis-datos-queries";
import { nombreDelFichero, trozosDeMisDatos } from "@/lib/rgpd/mis-datos";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

export async function GET(): Promise<Response> {
  const [user, athlete] = await Promise.all([getCurrentUser(), getCurrentAthlete()]);
  if (!user || !athlete) {
    return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  }

  const ahora = new Date();
  const trozos = trozosDeMisDatos(fuenteDeMisDatos(await createClient(), athlete, user, ahora));
  const codificador = new TextEncoder();
  const cuerpo = new ReadableStream<Uint8Array>({
    // `pull`: la página siguiente se lee solo cuando el cliente se ha llevado la anterior.
    async pull(controlador) {
      try {
        const { value, done } = await trozos.next();
        if (done) controlador.close();
        else controlador.enqueue(codificador.encode(value));
      } catch (e) {
        console.error("[mis-datos] stream", e instanceof Error ? e.message : e);
        controlador.error(e);
      }
    },
    async cancel() {
      await trozos.return(undefined);
    },
  });

  return new Response(cuerpo, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreDelFichero(ahora)}"`,
      "Cache-Control": "no-store",
    },
  });
}
