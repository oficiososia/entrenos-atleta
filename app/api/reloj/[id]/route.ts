/**
 * GET /api/reloj/[id]?formato=fit|zwo — «Descargar para mi reloj»: el entreno
 * planificado de UNA sesión como fichero (.FIT para Garmin y otros relojes,
 * .ZWO para Zwift), para importarlo a mano mientras Nexo no puede mandarlo por
 * intervals.icu (desde el 20-dic-2026 solo con el OAuth de cada atleta, y la
 * app aún no está registrada).
 *
 * Con la sesión del atleta y su RLS; sin sesión, 401; una sesión que no es
 * suya, 404. Solo lee. El fichero se genera AQUÍ, en el servidor: el SDK de
 * Garmin no puede viajar al navegador (su licencia, ver `lib/descargar-al-reloj/fit.ts`).
 */
import { NextResponse, type NextRequest } from "next/server";

import { getCurrentAthlete } from "@/lib/auth";
import { leerFormato } from "@/lib/descargar-al-reloj/disponible";
import { ficheroDelReloj } from "@/lib/descargar-al-reloj/fichero";
import { SIN_UMBRALES } from "@/lib/descargar-al-reloj/objetivos";
import { leerSesionParaElReloj, leerUmbralesDelReloj } from "@/lib/descargar-al-reloj/queries";

const SIN_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest, ctx: RouteContext<"/api/reloj/[id]">): Promise<Response> {
  const formato = leerFormato(request.nextUrl.searchParams.get("formato"));
  if (!formato) return NextResponse.json({ error: "Formato desconocido." }, { status: 400, headers: SIN_CACHE });

  const athlete = await getCurrentAthlete();
  if (!athlete) return NextResponse.json({ error: "Sin sesión." }, { status: 401, headers: SIN_CACHE });

  const { id } = await ctx.params;
  const sesion = await leerSesionParaElReloj(id).catch((e: unknown) => {
    console.error("[api/reloj] sesión", e instanceof Error ? e.message : e);
    return undefined;
  });
  if (sesion === undefined) return NextResponse.json({ error: "No se pudo leer la sesión." }, { status: 503, headers: SIN_CACHE });
  if (!sesion) return NextResponse.json({ error: "Esa sesión no está." }, { status: 404, headers: SIN_CACHE });

  const umbrales = (await leerUmbralesDelReloj(athlete.id, athlete.body_weight_kg ?? null)) ?? SIN_UMBRALES;
  const fichero = ficheroDelReloj({
    formato,
    titulo: sesion.title,
    fecha: sesion.scheduled_date,
    descripcion: sesion.description,
    discipline_code: sesion.discipline_code,
    structure: sesion.structure,
    strength: sesion.strength,
    umbrales,
  });
  if (!fichero) {
    return NextResponse.json({ error: "Esta sesión no tiene pasos que tu reloj pueda seguir." }, { status: 422, headers: SIN_CACHE });
  }

  return new Response(fichero.bytes as BodyInit, {
    headers: {
      ...SIN_CACHE,
      "Content-Type": fichero.tipoMime,
      "Content-Disposition": `attachment; filename="${fichero.nombre}"`,
    },
  });
}
