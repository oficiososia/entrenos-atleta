import { NextResponse } from "next/server";

import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * GET `/preparar/mis-datos/<ficha>/descargar` — «Descargar mis datos» (RGPD
 * art. 15 y 20): todo lo que devuelve la base del enlace personal, en JSON.
 * Apagada la página, 404. Sin caché.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ ficha: string }> }): Promise<Response> {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t) return NextResponse.json({ error: "Este enlace ya no vale." }, { status: 404 });
  return new NextResponse(JSON.stringify(t.crudo, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mis-datos-preparar-carrera.json"',
      "Cache-Control": "no-store",
    },
  });
}
