import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FitNoValido, TAMANO_MAXIMO_SUBIDA } from "@/lib/actividades/fit/leer-fit";
import { nombreAceptado } from "@/lib/actividades/fit/desempaquetar";
import { guardarSubida, prepararSubida } from "@/lib/actividades/fit/subida";
import { mensajeDeFitNoValido } from "@/lib/actividades/fit/mensajes";
import { mismoSitio } from "@/lib/preparacion-carrera/chat-modelo";

/**
 * POST /api/actividades/subir — subir el .FIT de una actividad hecha
 * (`lib/actividades/fit/subida.ts`). `multipart/form-data`:
 *
 *   · `fichero`: UN .FIT, o el .zip de Garmin Connect con él dentro, o un
 *     .fit.gz (hasta 4 MB; se lee aquí, en el servidor). Varios ficheros son
 *     varias peticiones: el límite de Vercel (4,5 MB) es por petición, y así
 *     uno que falla no se lleva a los demás.
 *   · `paso`: `leer` (vista previa, no escribe nada) o `guardar`.
 *   · `asignacion` (opcional): la sesión planificada desde la que se sube.
 *
 * Contesta con una lista, `tramos`: un multideporte son varias actividades.
 * Que la salida ya esté no es un error: cada tramo dice si se guardó, si ya
 * estaba o si se le añadió lo que le faltaba. Repetir la petición no duplica.
 *
 * El fichero viaja dos veces (leer y guardar): así no se guarda nada a medias
 * entre las dos y el servidor no recuerda nada. Un .FIT pesa poco.
 */

/** Leer un fichero largo, guardarlo y medir sus segmentos. */
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  if (!mismoSitio(request.headers, request.url)) {
    return NextResponse.json({ ok: false, error: "Vuelve a intentarlo desde la app." }, { status: 403 });
  }
  const athlete = await requireAthlete();

  // Antes de leer el cuerpo: un fichero enorme se corta aquí.
  const largo = Number(request.headers.get("content-length") ?? 0);
  if (largo > TAMANO_MAXIMO_SUBIDA + 64 * 1024) {
    return NextResponse.json({ ok: false, error: mensajeDeFitNoValido("demasiado_grande") }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "No nos ha llegado el fichero. Vuelve a elegirlo." }, { status: 400 });
  }
  const fichero = form.get("fichero");
  const paso = form.get("paso") === "guardar" ? "guardar" : "leer";
  const asignacion = form.get("asignacion");
  if (!(fichero instanceof File)) {
    return NextResponse.json({ ok: false, error: "No nos ha llegado el fichero. Vuelve a elegirlo." }, { status: 400 });
  }
  if (!nombreAceptado(fichero.name)) {
    return NextResponse.json({ ok: false, error: mensajeDeFitNoValido("no_es_fit") }, { status: 415 });
  }
  if (fichero.size > TAMANO_MAXIMO_SUBIDA) {
    return NextResponse.json({ ok: false, error: mensajeDeFitNoValido("demasiado_grande") }, { status: 413 });
  }

  const bytes = new Uint8Array(await fichero.arrayBuffer());
  const supabase = await createClient();
  try {
    if (paso === "leer") {
      const vista = await prepararSubida(supabase, athlete.id, bytes);
      return NextResponse.json({ ok: true, vista });
    }
    const r = await guardarSubida(supabase, athlete.id, bytes, {
      asignacionId: typeof asignacion === "string" && /^[0-9a-f-]{36}$/i.test(asignacion) ? asignacion : null,
    });
    if (!r.ok) {
      console.error("[api.actividades.subir]", r.mensaje);
      return NextResponse.json({ ok: false, error: "No hemos podido guardarla. Inténtalo de nuevo." }, { status: 500 });
    }
    for (const ruta of ["/", "/actividades", "/calendario", "/analitica", "/rutas"]) revalidatePath(ruta);
    return NextResponse.json({ ok: true, tramos: r.tramos });
  } catch (e) {
    if (e instanceof FitNoValido) {
      return NextResponse.json({ ok: false, error: mensajeDeFitNoValido(e.motivo) }, { status: 422 });
    }
    console.error("[api.actividades.subir]", e);
    return NextResponse.json({ ok: false, error: "No hemos podido leer el fichero. Inténtalo de nuevo." }, { status: 500 });
  }
}
