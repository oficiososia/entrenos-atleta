import { NextResponse } from "next/server";

import { bajaEnUnToque, exigirPaginaPublica, FICHA } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * POST `/api/preparar/baja/<ficha>` — la baja en UN clic de las cabeceras
 * `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`
 * (RFC 8058; CHECKLIST C-02). Responde 200 siempre (no dice si la ficha
 * existía). Apagada la página, 404.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ ficha: string }> }): Promise<Response> {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  if (FICHA.test(ficha)) await bajaEnUnToque(await createClient(), c.secreto, ficha);
  return NextResponse.json({ ok: true });
}
