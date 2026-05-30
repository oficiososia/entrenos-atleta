import Link from "next/link";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  DISCIPLINE_META,
  sportLabel,
  sportToDiscipline,
} from "@/lib/strava/discipline";
import {
  formatCalories,
  formatDateLong,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatTimeShort,
  intensityLabel,
} from "@/lib/strava/format";

export const dynamic = "force-dynamic";

interface ActivityDetail {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  elapsed_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  weighted_average_watts: number | null;
  max_watts: number | null;
  kilojoules: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  trainer: boolean | null;
  commute: boolean | null;
}

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, name, sport_type, start_date_local, distance_m, moving_time_s, elapsed_time_s, " +
        "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
        "average_watts, weighted_average_watts, max_watts, kilojoules, calories, " +
        "has_heartrate, trainer, commute",
    )
    .eq("id", numericId)
    .maybeSingle();

  if (error || !data) notFound();

  const a = data as unknown as ActivityDetail;
  const discipline = sportToDiscipline(a.sport_type);
  const meta = discipline ? DISCIPLINE_META[discipline] : null;
  const stravaUrl = `https://www.strava.com/activities/${a.id}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <Link
        href="/strava"
        className="mb-4 inline-block text-sm text-neutral-500 hover:underline"
      >
        ← Volver a Strava
      </Link>

      {/* Cabecera */}
      <header className="mb-6 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-4">
          <div
            className={`flex size-14 shrink-0 items-center justify-center rounded-xl text-3xl ${meta?.bg ?? "bg-neutral-100"}`}
          >
            {meta?.emoji ?? "🏅"}
          </div>
          <div className="flex flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta?.bg ?? "bg-neutral-100"} ${meta?.fg ?? "text-neutral-700"}`}
              >
                {sportLabel(a.sport_type)}
              </span>
              {a.trainer && (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-700">
                  indoor
                </span>
              )}
              {a.commute && (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-700">
                  commute
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-semibold text-neutral-900">
              {a.name ?? "Actividad sin nombre"}
            </h1>
            <p className="text-xs text-neutral-500">
              {formatDateLong(a.start_date_local)} ·{" "}
              {formatTimeShort(a.start_date_local)}
            </p>
          </div>
        </div>
      </header>

      {/* Métricas principales */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Distancia" value={formatDistance(a.distance_m)} primary />
        <Tile label="Tiempo móvil" value={formatDuration(a.moving_time_s)} primary />
        <Tile
          label={intensityLabel(discipline)}
          value={formatIntensity(a.average_speed_ms, discipline)}
          primary
        />
        <Tile label="Desnivel+" value={formatElevation(a.total_elevation_gain)} primary />

        {a.elapsed_time_s != null && a.elapsed_time_s !== a.moving_time_s && (
          <Tile
            label="Tiempo total"
            value={formatDuration(a.elapsed_time_s)}
          />
        )}
        {a.has_heartrate && (
          <>
            <Tile label="FC media" value={formatHR(a.average_heartrate)} />
            <Tile label="FC máxima" value={formatHR(a.max_heartrate)} />
          </>
        )}
        {discipline === "ciclismo" && a.average_watts != null && (
          <>
            <Tile label="Potencia media" value={formatPower(a.average_watts)} />
            {a.weighted_average_watts != null && (
              <Tile
                label="Potencia normalizada"
                value={formatPower(a.weighted_average_watts)}
              />
            )}
            {a.max_watts != null && (
              <Tile label="Potencia máx" value={formatPower(a.max_watts)} />
            )}
            {a.kilojoules != null && (
              <Tile label="Trabajo" value={`${Math.round(a.kilojoules)} kJ`} />
            )}
          </>
        )}
        {a.calories != null && (
          <Tile label="Calorías" value={formatCalories(a.calories)} />
        )}
      </section>

      <a
        href={stravaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-medium text-white hover:bg-[#e34602]"
      >
        Ver en Strava ↗
      </a>
    </div>
  );
}

function Tile({
  label,
  value,
  primary,
}: {
  label: string;
  value: string;
  primary?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span
        className={
          primary
            ? "mt-1 text-2xl font-semibold tabular-nums text-neutral-900"
            : "mt-1 text-base tabular-nums text-neutral-900"
        }
      >
        {value}
      </span>
    </div>
  );
}
