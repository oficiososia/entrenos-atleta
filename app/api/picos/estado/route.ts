/**
 * `GET /api/picos/estado` — cómo van las curvas de picos del atleta de la
 * sesión: `listo`, `calculando` o `error`. Lo pregunta la tarjeta de Analítica
 * mientras dice «Calculando tus curvas…» (`components/analitica/estado-de-picos.tsx`)
 * y, cuando está, refresca la página una vez.
 *
 * Solo lee la fila guardada (`fn_picos_estado`, RLS del atleta, unos ms). Si
 * lo guardado está caducado y nadie lo calcula (p. ej. el recálculo anterior se
 * cayó), lo relanza en segundo plano con `after` (`picos-persistidos.ts`).
 */
import { NextResponse } from "next/server";

import { getCurrentAthlete } from "@/lib/auth";
import { estadoDePicos } from "@/lib/actividades/cached-queries";

/** Lo que dura el recálculo en segundo plano que pueda lanzar (`after` corre hasta aquí). */
export const maxDuration = 60;

export async function GET(): Promise<Response> {
  const athlete = await getCurrentAthlete();
  if (!athlete) return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  const estado = await estadoDePicos(athlete.id);
  return NextResponse.json({ estado }, { headers: { "Cache-Control": "no-store" } });
}
