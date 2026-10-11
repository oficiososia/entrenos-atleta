// ESPEJO de entrenos-online/lib/strava/metrics-sql.ts — adaptado: + getAthletePmcVisible (el arranque del CTL, bd9b5a2), que el forecast usa para su histórico; allí el arranque lo pasa el llamador. Las tres lecturas del forecast en paralelo (413be85) ya están en los dos. Un arreglo aquí debe llevarse allí (y al revés).
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  CTL_WARMUP_DAYS,
  computePMC,
  computePmcForecast,
  estimatePlannedTss,
  type PhysiologyThresholds,
  type PmcPoint,
} from "./metrics";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import type { DisciplineCode } from "@/lib/workouts/stringify";

type SC = SupabaseClient<Database>;

const DISCIPLINES: DisciplineCode[] = ["natacion", "ciclismo", "carrera"];
function asDiscipline(code: string | null | undefined): DisciplineCode | null {
  return code && (DISCIPLINES as string[]).includes(code)
    ? (code as DisciplineCode)
    : null;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Carga los umbrales fisiológicos del atleta. Devuelve nulls si no hay fila.
 */
export async function getAthleteThresholds(
  supabase: SC,
  athleteId: string,
): Promise<PhysiologyThresholds> {
  const { data, error } = await supabase
    .from("athlete_physiology")
    .select(
      "ftp_watts, threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
    .eq("athlete_id", athleteId)
    .maybeSingle();

  if (error) console.error("[metrics-sql.getAthleteThresholds]", error);

  return {
    ftpWatts: data?.ftp_watts ?? null,
    thresholdHr: data?.threshold_hr ?? null,
    maxHr: data?.max_hr ?? null,
    thresholdPaceSPerKm: data?.threshold_pace_s_per_km ?? null,
    cssSwimSPer100m: data?.css_swim_s_per_100m ?? null,
  };
}

interface TssDailyRow {
  start_date_local: string;
  tss: number | null;
}

/**
 * Devuelve la curva PMC del atleta durante los últimos `days` días (90 por
 * defecto). Agrupa por fecha local sumando TSS y delega en `computePMC`.
 */
export async function getAthletePMC(
  supabase: SC,
  athleteId: string,
  days = 90,
): Promise<PmcPoint[]> {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  const sinceIso = since.toISOString();

  const { data, error } = await supabase
    .from("strava_activities")
    .select("start_date_local, tss")
    .eq("athlete_id", athleteId)
    .gte("start_date_local", sinceIso)
    .order("start_date_local", { ascending: true });

  if (error) {
    console.error("[metrics-sql.getAthletePMC]", error);
    return [];
  }

  const daily = new Map<string, number>();
  for (const row of (data ?? []) as TssDailyRow[]) {
    if (row.tss == null) continue;
    const date = row.start_date_local.slice(0, 10);
    daily.set(date, (daily.get(date) ?? 0) + Number(row.tss));
  }

  // Si no hay nada, devuelve serie vacía: el caller decide qué mostrar.
  if (daily.size === 0) return [];

  // Asegura un punto "ancla" hoy para que la EWMA llegue a hoy aunque la
  // última actividad sea de hace una semana.
  const todayIso = new Date().toISOString().slice(0, 10);
  if (!daily.has(todayIso)) daily.set(todayIso, 0);

  const series = Array.from(daily.entries())
    .map(([date, tss]) => ({ date, tss }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return computePMC(series, days);
}

/**
 * La PMC que se PINTA: los últimos `visibleDays` días, pero calculados con
 * `CTL_WARMUP_DAYS` de historia detrás.
 *
 * `getAthletePMC(…, days)` arranca la EWMA en cero `days` días atrás, así que
 * pedirle la ventana que se va a enseñar —28, 90— devuelve un CTL frío y BAJO
 * (al 49% y al 88% de su valor real, respectivamente). Aquí se lee la historia
 * larga para calentar el modelo y se recorta DESPUÉS de calcular: el recorte
 * es de lo que se ve, no de lo que se suma. Es el arreglo de `f3033aa` en el
 * repo del entrenador, que esta app no había recibido.
 *
 * 180 días de un solo atleta quedan muy por debajo del tope de 1.000 filas de
 * PostgREST (haría falta más de cinco actividades al día); si eso cambiara,
 * el síntoma sería un CTL bajo SIN error, así que habría que paginar.
 */
export async function getAthletePmcVisible(
  supabase: SC,
  athleteId: string,
  visibleDays: number,
): Promise<PmcPoint[]> {
  const points = await getAthletePMC(
    supabase,
    athleteId,
    Math.max(visibleDays, CTL_WARMUP_DAYS),
  );
  return points.slice(-visibleDays);
}

/* -------------------------------------------------------- Forecast (A3) ---- */

interface FutureAssignmentRow {
  scheduled_date: string;
  workouts: {
    structure: unknown;
    workout_blocks: {
      structure: unknown;
      disciplines: { code: string } | null;
    } | null;
  } | null;
  workout_sessions: {
    disciplines: { code: string } | null;
  } | null;
}

/**
 * Devuelve histórico real (últimos `historicalDays`, calentados con
 * `CTL_WARMUP_DAYS`: ver `getAthletePmcVisible`) + forecast futuro
 * (`futureDays`) usando TSS planeado de los `workout_assignments` futuros
 * del atleta.
 *
 * RLS atleta: las policies de `workout_assignments` ya filtran por el atleta
 * autenticado (no necesitamos `.eq("athlete_id", ...)`). Aún así, en este
 * helper service-friendly se filtra explícitamente por la cadena
 * periodizations.athlete_id si se invoca con el cliente admin.
 */
export async function getAthletePmcForecast(
  supabase: SC,
  athleteId: string,
  historicalDays = 30,
  futureDays = 60,
): Promise<{ historical: PmcPoint[]; forecast: PmcPoint[] }> {
  // Las TRES lecturas son independientes entre sí: el histórico no condiciona
  // qué assignments se piden (la ventana futura sale de la fecha de hoy, no del
  // último punto de la serie) y los umbrales no dependen de ninguna de las dos.
  // Encadenarlas con `await` sumaba tres viajes a la base de datos en serie —
  // en una conexión con 80 ms de ida y vuelta eso son ~160 ms regalados en
  // CADA carga de /strava. Se piden a la vez y se paga el más lento, no la suma.
  //
  // El orden de evaluación no cambia ningún resultado: `lastH`, el filtro de
  // fechas y la estimación de TSS se calculan igual después, con los tres
  // valores ya resueltos.
  const today = todayIso();
  // Ventana futura: today+1 .. today+futureDays.
  const fromIso = addDaysIso(today, 1);
  const toIso = addDaysIso(today, futureDays);

  const [historical, assignmentsRes, thresholds] = await Promise.all([
    getAthletePmcVisible(supabase, athleteId, historicalDays),
    supabase
      .from("workout_assignments")
      .select(
        `
        scheduled_date,
        workouts (
          structure,
          workout_blocks ( structure, disciplines ( code ) )
        ),
        workout_sessions!workout_assignments_session_id_fkey (
          disciplines ( code )
        ),
        microcycles!inner (
          mesocycles!inner (
            periodizations!inner ( athlete_id )
          )
        )
      `,
      )
      .gte("scheduled_date", fromIso)
      .lte("scheduled_date", toIso)
      .eq("microcycles.mesocycles.periodizations.athlete_id", athleteId),
    // Los umbrales no se usan en la fórmula relativa, pero forman parte de la
    // API de `estimatePlannedTss`.
    getAthleteThresholds(supabase, athleteId),
  ]);

  const lastH: PmcPoint =
    historical.at(-1) ?? {
      date: today,
      tss: 0,
      ctl: 0,
      atl: 0,
      tsb: 0,
    };

  const { data, error } = assignmentsRes;
  if (error) {
    console.error("[metrics-sql.getAthletePmcForecast]", error);
    return { historical, forecast: [] };
  }

  // 4. estimar TSS por assignment y agregar por fecha.
  const plannedByDate = new Map<string, number>();
  for (const row of (data ?? []) as unknown as FutureAssignmentRow[]) {
    if (!row.workouts) continue;
    // Coalesce: usa workouts.structure si es válida; si no, cae a
    // workout_blocks.structure. Es el arreglo del entrenador (`d8e2e69`,
    // 2026-06-21: con las familias de bloques la estructura puede vivir solo en
    // el bloque) que esta copia no había recibido: sin él, ese entreno no
    // sumaba TSS a la proyección.
    const structure = isValidStructure(row.workouts.structure)
      ? (row.workouts.structure as WorkoutStructure)
      : isValidStructure(row.workouts.workout_blocks?.structure)
        ? (row.workouts.workout_blocks!.structure as WorkoutStructure)
        : null;
    const discipline =
      asDiscipline(row.workouts.workout_blocks?.disciplines?.code) ??
      asDiscipline(row.workout_sessions?.disciplines?.code);
    if (!structure) continue;
    const tss = estimatePlannedTss(structure, discipline, thresholds);
    if (tss == null || tss <= 0) continue;
    const date = row.scheduled_date.slice(0, 10);
    plannedByDate.set(date, (plannedByDate.get(date) ?? 0) + tss);
  }

  // 5. forecast
  const forecast = computePmcForecast(lastH, plannedByDate, today, futureDays);
  return { historical, forecast };
}
