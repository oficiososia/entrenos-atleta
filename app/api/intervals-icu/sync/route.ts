import { NextResponse } from "next/server";

import { getCurrentAthlete, requireUser } from "@/lib/auth";
import { fetchIcuActivities } from "@/lib/intervals-icu/activities";
import { emparejarConStrava, type IcuCandidata } from "@/lib/intervals-icu/dedupe";
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { fetchStravaParaDedupe, upsertIcuActivities } from "@/lib/intervals-icu/store";

/**
 * POST /api/intervals-icu/sync?days=90
 *
 * Trae de intervals.icu lo que el atleta ha entrenado y lo guarda, marcando lo
 * que ya teníamos por Strava para no contarlo dos veces.
 *
 * Corre en LA APP DEL ATLETA y con SU permiso: es su cuenta y son sus datos. La
 * app del entrenador lee después lo guardado, como ya hace con Strava.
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
    credential: { kind: "athlete-token", accessToken: token },
    oldest,
    newest,
  });

  if (!traidas.ok) {
    // 401 aquí significa reconectar, no reintentar: su OAuth no tiene refresco.
    const code = traidas.reason === "unauthorized" ? 401 : 502;
    return NextResponse.json({ error: traidas.message }, { status: code });
  }

  const stravaEnVentana = await fetchStravaParaDedupe({
    athleteId: athlete.id,
    oldest,
    newest,
  });

  const candidatas: IcuCandidata[] = traidas.data.map((a) => ({
    id: a.id,
    source: a.source,
    externalId: a.external_id,
    startLocal: a.start_date_local,
    movingTimeS: a.moving_time_s,
    type: a.type,
  }));
  const emparejadas = emparejarConStrava(candidatas, stravaEnVentana);

  const filas = traidas.data.map((a) => ({
    ...a,
    matched_strava_id: emparejadas.get(a.id) ?? null,
  }));

  const guardado = await upsertIcuActivities(filas);
  if (!guardado.ok) {
    return NextResponse.json(
      { error: guardado.message ?? "No se han podido guardar." },
      { status: 500 },
    );
  }

  const duplicadas = filas.filter((f) => f.matched_strava_id !== null).length;
  return NextResponse.json({
    ok: true,
    ventana: { oldest, newest },
    traidas: filas.length,
    // Cuántas ya teníamos por Strava: no son nuevas, son la misma sesión.
    yaEnStrava: duplicadas,
    nuevas: filas.length - duplicadas,
  });
}
