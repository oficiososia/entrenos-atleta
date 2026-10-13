import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";

import { getCurrentAthlete, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchIcuActivities } from "@/lib/intervals-icu/activities";
import { traerDetalleIcu } from "@/lib/intervals-icu/detalle";
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import {
  enlacesDeLoTraido,
  fetchEnlacesGuardados,
  fetchStravaParaDetectar,
  guardarActividadesIcu,
  idsSinStreams,
} from "@/lib/intervals-icu/store";
import type { ClienteActividades } from "@/lib/actividades/leer";
import { backfillTssForAthlete } from "@/lib/strava/metrics-backfill";
import { stravaAthleteTag } from "@/lib/strava/cached-queries";

/**
 * Cuántas actividades recientes, como mucho, piden además su detalle (streams
 * e intervalos: dos llamadas a su API cada una) en una traída. Las demás lo
 * piden al abrirse su detalle.
 */
const DETALLE_POR_TRAIDA = 20;

/**
 * POST /api/intervals-icu/sync?days=90
 *
 * Trae de intervals.icu lo que el atleta ha entrenado —todo lo que su API da de
 * cada actividad, sus zonas y, para las más recientes, sus streams y sus
 * vueltas— y lo guarda ENLAZANDO cada sesión con su gemela de Strava si la hay
 * (`detectarGemelas`, lib/actividades/fusion.ts): la misma sesión no se cuenta
 * dos veces. Después recalcula el TSS de la ventana sobre las actividades ya
 * fundidas (si el pulso solo llega por intervals.icu, el TSS lo aprovecha).
 *
 * Corre en LA APP DEL ATLETA y con SU permiso: es su cuenta y son sus datos. La
 * app del entrenador lee lo guardado (`lib/actividades/leer.ts`).
 *
 * De momento se dispara a mano (un botón en Ajustes). Cuando intervals.icu dé
 * de alta la app, su OAuth trae webhooks y esto pasa a ser automático — el
 * mismo salto que dio Strava con su webhook.
 */
export async function POST(request: Request): Promise<Response> {
  await requireUser();

  const athlete = await getCurrentAthlete();
  if (!athlete) {
    return NextResponse.json({ error: "Sin atleta vinculado." }, { status: 403 });
  }

  const status = await getIntervalsIcuStatus();
  if (!status.icuAthleteId) {
    return NextResponse.json(
      { error: "Todavía no has conectado tu cuenta de intervals.icu." },
      { status: 400 },
    );
  }

  const token = await getIcuToken(athlete.id);
  if (!token) {
    return NextResponse.json(
      { error: "Hace falta que conectes tu cuenta de intervals.icu desde Ajustes." },
      { status: 400 },
    );
  }
  const credential = { kind: "athlete-token" as const, accessToken: token };

  // Ventana. 90 días por defecto: cubre un mesociclo largo y su comparación con
  // el anterior sin pedirle a su API un histórico entero en cada traída.
  const url = new URL(request.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 90, 1), 400);
  const hoy = new Date();
  const desde = new Date(hoy.getTime() - days * 86400000);
  const newest = hoy.toISOString().slice(0, 10);
  const oldest = desde.toISOString().slice(0, 10);

  const traidas = await fetchIcuActivities({
    icuAthleteId: status.icuAthleteId,
    athleteId: athlete.id,
    credential,
    oldest,
    newest,
  });

  if (!traidas.ok) {
    // 401 aquí significa reconectar, no reintentar: su OAuth no tiene refresco.
    const code = traidas.reason === "unauthorized" ? 401 : 502;
    return NextResponse.json({ error: traidas.message }, { status: code });
  }

  const supabase = (await createClient()) as ClienteActividades;

  // Enlazar con Strava: la detección única, sobre lo de Strava de la ventana y
  // los enlaces que la base ya tenga.
  const ids = traidas.data.map((t) => t.fila.id);
  const [strava, guardados] = await Promise.all([
    fetchStravaParaDetectar(supabase, { athleteId: athlete.id, oldest, newest }),
    fetchEnlacesGuardados(supabase, ids),
  ]);
  if (!strava) {
    return NextResponse.json(
      { error: "No se han podido leer tus actividades de Strava para no contar nada dos veces." },
      { status: 500 },
    );
  }
  const enlaces = enlacesDeLoTraido(traidas.data, strava, guardados);

  const guardado = await guardarActividadesIcu(supabase, traidas.data, enlaces);
  if (!guardado.ok) {
    return NextResponse.json(
      { error: guardado.message ?? "No se han podido guardar." },
      { status: 500 },
    );
  }

  // El detalle (streams y vueltas) de las más recientes que aún no lo tienen.
  let conDetalle = 0;
  if (!guardado.sinMigracion) {
    const recientes = [...traidas.data]
      .sort((a, b) => b.fila.start_date_local.localeCompare(a.fila.start_date_local))
      .map((t) => t.fila.id);
    const pendientes = (await idsSinStreams(supabase, recientes)).slice(0, DETALLE_POR_TRAIDA);
    for (let i = 0; i < pendientes.length; i += 4) {
      const tanda = await Promise.all(
        pendientes
          .slice(i, i + 4)
          .map((id) => traerDetalleIcu({ supabase, icuActivityId: id, credential })),
      );
      conDetalle += tanda.filter((r) => r.ok && r.streams).length;
    }
  }

  // El TSS de la ventana, sobre las actividades YA fundidas.
  const tss = await backfillTssForAthlete(supabase, athlete.id, { forceAll: true, desde: oldest });

  revalidateTag(stravaAthleteTag(athlete.id), "max");
  revalidatePath("/strava");
  revalidatePath("/calendario");

  const duplicadas = [...enlaces.values()].filter((v) => v !== null).length;
  return NextResponse.json({
    ok: true,
    ventana: { oldest, newest },
    traidas: traidas.data.length,
    // Cuántas ya teníamos por Strava: no son nuevas, son la misma sesión.
    yaEnStrava: duplicadas,
    nuevas: traidas.data.length - duplicadas,
    conDetalle,
    tssRecalculado: tss.updated,
  });
}
