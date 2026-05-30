import Link from "next/link";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";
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
import { ActivityMap } from "@/components/strava/activity-map";
import { ZoneBars } from "@/components/strava/zone-bars";
import { SplitsTable, type SplitMetric } from "@/components/strava/splits-table";
import { BestEfforts, type BestEffort } from "@/components/strava/best-efforts";
import {
  StreamsChart,
  type CompactStreams,
} from "@/components/strava/streams-chart";
import type { ZoneBucket } from "@/lib/strava/zones";

export const dynamic = "force-dynamic";

interface ActivityFull {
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
  description: string | null;
  suffer_score: number | null;
  device_name: string | null;
  map_polyline: string | null;
}

interface DetailRow {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  splits_metric: SplitMetric[] | null;
  best_efforts: BestEffort[] | null;
  streams: CompactStreams | null;
}

async function fetchActivity(id: number): Promise<ActivityFull | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, name, sport_type, start_date_local, distance_m, moving_time_s, elapsed_time_s, " +
        "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
        "average_watts, weighted_average_watts, max_watts, kilojoules, calories, " +
        "has_heartrate, trainer, commute, description, suffer_score, device_name, map_polyline",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as unknown as ActivityFull;
}

async function fetchDetail(id: number): Promise<DetailRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("strava_activity_details")
    .select("hr_zone_buckets, power_zone_buckets, splits_metric, best_efforts, streams")
    .eq("activity_id", id)
    .maybeSingle();
  return (data as unknown as DetailRow) ?? null;
}

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  let activity = await fetchActivity(numericId);
  if (!activity) notFound();

  let detail = await fetchDetail(numericId);
  // Autofetch one-shot si no hay detalle todavía
  if (!detail) {
    const r = await fetchAndStoreActivityDetail(numericId);
    if (r.ok) {
      detail = await fetchDetail(numericId);
      activity = (await fetchActivity(numericId)) ?? activity;
    }
  }

  const discipline = sportToDiscipline(activity.sport_type);
  const meta = discipline ? DISCIPLINE_META[discipline] : null;
  const stravaUrl = `https://www.strava.com/activities/${activity.id}`;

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
                {sportLabel(activity.sport_type)}
              </span>
              {activity.trainer && (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-700">
                  indoor
                </span>
              )}
              {activity.commute && (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-700">
                  commute
                </span>
              )}
              {activity.suffer_score != null && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                  Sufrimiento {activity.suffer_score}
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-semibold text-neutral-900">
              {activity.name ?? "Actividad sin nombre"}
            </h1>
            <p className="text-xs text-neutral-500">
              {formatDateLong(activity.start_date_local)} ·{" "}
              {formatTimeShort(activity.start_date_local)}
              {activity.device_name && <> · {activity.device_name}</>}
            </p>
          </div>
        </div>
        {activity.description && (
          <p className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700 whitespace-pre-wrap">
            {activity.description}
          </p>
        )}
      </header>

      {/* Mapa */}
      {activity.map_polyline && (
        <div className="mb-6">
          <ActivityMap polyline={activity.map_polyline} />
        </div>
      )}

      {/* Métricas principales */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Distancia" value={formatDistance(activity.distance_m)} primary />
        <Tile label="Tiempo móvil" value={formatDuration(activity.moving_time_s)} primary />
        <Tile
          label={intensityLabel(discipline)}
          value={formatIntensity(activity.average_speed_ms, discipline)}
          primary
        />
        <Tile label="Desnivel+" value={formatElevation(activity.total_elevation_gain)} primary />

        {activity.elapsed_time_s != null &&
          activity.elapsed_time_s !== activity.moving_time_s && (
            <Tile label="Tiempo total" value={formatDuration(activity.elapsed_time_s)} />
          )}
        {activity.has_heartrate && (
          <>
            <Tile label="FC media" value={formatHR(activity.average_heartrate)} />
            <Tile label="FC máxima" value={formatHR(activity.max_heartrate)} />
          </>
        )}
        {discipline === "ciclismo" && activity.average_watts != null && (
          <>
            <Tile label="Potencia media" value={formatPower(activity.average_watts)} />
            {activity.weighted_average_watts != null && (
              <Tile
                label="Potencia norm."
                value={formatPower(activity.weighted_average_watts)}
              />
            )}
            {activity.max_watts != null && (
              <Tile label="Potencia máx" value={formatPower(activity.max_watts)} />
            )}
            {activity.kilojoules != null && (
              <Tile label="Trabajo" value={`${Math.round(activity.kilojoules)} kJ`} />
            )}
          </>
        )}
        {activity.calories != null && (
          <Tile label="Calorías" value={formatCalories(activity.calories)} />
        )}
      </section>

      {/* Tiempo en zonas */}
      {(detail?.hr_zone_buckets?.length || detail?.power_zone_buckets?.length) && (
        <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {detail.hr_zone_buckets && detail.hr_zone_buckets.length > 0 && (
            <ZoneBars
              buckets={detail.hr_zone_buckets}
              kind="hr"
              title="Tiempo en zonas de FC"
            />
          )}
          {detail.power_zone_buckets && detail.power_zone_buckets.length > 0 && (
            <ZoneBars
              buckets={detail.power_zone_buckets}
              kind="power"
              title="Tiempo en zonas de potencia"
            />
          )}
        </div>
      )}

      {/* Streams chart */}
      {detail?.streams && (
        <div className="mb-6">
          <StreamsChart streams={detail.streams} />
        </div>
      )}

      {/* Splits */}
      {detail?.splits_metric && detail.splits_metric.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-neutral-500">
            Splits por km
          </h3>
          <SplitsTable splits={detail.splits_metric} />
        </div>
      )}

      {/* Best efforts */}
      {detail?.best_efforts && detail.best_efforts.length > 0 && (
        <div className="mb-6">
          <BestEfforts efforts={detail.best_efforts} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={stravaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-medium text-white hover:bg-[#e34602]"
        >
          Ver en Strava ↗
        </a>
        <form action={`/api/strava/activity/${activity.id}/sync`} method="POST">
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
          >
            Re-sincronizar detalle
          </button>
        </form>
      </div>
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
