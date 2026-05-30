import Link from "next/link";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";
import {
  DISCIPLINE_META,
  sportLabel,
} from "@/lib/strava/discipline";
import { getSportConfig } from "@/lib/strava/discipline-config";
import {
  cadenceLabel,
  formatCadence,
  formatCalories,
  formatDateLong,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatSpeed,
  formatTimeShort,
  intensityLabel,
} from "@/lib/strava/format";
import { lapsToLengths, totalLengths, averageSwolf, type SwimLap } from "@/lib/strava/swim";
import { ActivityMap } from "@/components/strava/activity-map";
import { ZoneBars } from "@/components/strava/zone-bars";
import { SplitsTable, type SplitMetric } from "@/components/strava/splits-table";
import { BestEfforts, type BestEffort } from "@/components/strava/best-efforts";
import {
  StreamsChart,
  type CompactStreams,
} from "@/components/strava/streams-chart";
import { LapsTable, type LapRow } from "@/components/strava/laps-table";
import { SwimLengths } from "@/components/strava/swim-lengths";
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
  max_speed: number | null;
  average_cadence: number | null;
  average_swim_cadence: number | null;
  pool_length: number | null;
  device_watts: boolean | null;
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
  laps: LapRow[] | null;
}

async function fetchActivity(id: number): Promise<ActivityFull | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, name, sport_type, start_date_local, distance_m, moving_time_s, elapsed_time_s, " +
        "total_elevation_gain, average_speed_ms, max_speed, average_cadence, " +
        "average_swim_cadence, pool_length, device_watts, " +
        "average_heartrate, max_heartrate, average_watts, weighted_average_watts, " +
        "max_watts, kilojoules, calories, has_heartrate, trainer, commute, " +
        "description, suffer_score, device_name, map_polyline",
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
    .select(
      "hr_zone_buckets, power_zone_buckets, splits_metric, best_efforts, streams, laps",
    )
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
  if (!detail) {
    const r = await fetchAndStoreActivityDetail(numericId);
    if (r.ok) {
      detail = await fetchDetail(numericId);
      activity = (await fetchActivity(numericId)) ?? activity;
    }
  }

  const cfg = getSportConfig(activity.sport_type);
  const meta = cfg.discipline ? DISCIPLINE_META[cfg.discipline] : null;
  const stravaUrl = `https://www.strava.com/activities/${activity.id}`;

  // Cálculos específicos de natación
  const swimLengths = cfg.showSwimLengths
    ? lapsToLengths(detail?.laps as unknown as SwimLap[] | null, activity.pool_length)
    : [];
  const swolfAvg = cfg.showSwimLengths ? averageSwolf(swimLengths) : null;
  const lengthsCount =
    cfg.showSwimLengths ? totalLengths(activity.distance_m, activity.pool_length) : null;

  const showMap = cfg.showMap && !!activity.map_polyline;
  const showPower = cfg.showPower && activity.average_watts != null;
  const cadenceValue =
    cfg.cadenceKind === "strokes"
      ? activity.average_swim_cadence
      : activity.average_cadence;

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
              {cfg.discipline === "ciclismo" && activity.device_watts === false && (
                <span
                  className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-700"
                  title="Potencia estimada sin medidor real"
                >
                  potencia estimada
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
              {cfg.showSwimLengths && activity.pool_length && (
                <> · Piscina {Math.round(activity.pool_length)}m</>
              )}
            </p>
          </div>
        </div>
        {activity.description && (
          <p className="rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700 whitespace-pre-wrap">
            {activity.description}
          </p>
        )}
      </header>

      {/* Mapa si aplica */}
      {showMap && (
        <div className="mb-6">
          <ActivityMap polyline={activity.map_polyline} />
        </div>
      )}

      {/* Tiles principales */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Distancia" value={formatDistance(activity.distance_m)} primary />
        <Tile label="Tiempo móvil" value={formatDuration(activity.moving_time_s)} primary />
        <Tile
          label={intensityLabel(cfg.discipline)}
          value={formatIntensity(activity.average_speed_ms, cfg.discipline)}
          primary
        />
        {cfg.showElevation ? (
          <Tile
            label="Desnivel+"
            value={formatElevation(activity.total_elevation_gain)}
            primary
          />
        ) : cfg.showSwimLengths ? (
          <Tile
            label="Largos"
            value={lengthsCount != null ? String(lengthsCount) : "—"}
            primary
          />
        ) : (
          <Tile label="Calorías" value={formatCalories(activity.calories)} primary />
        )}

        {/* Secundarias */}
        {activity.elapsed_time_s != null &&
          activity.elapsed_time_s !== activity.moving_time_s && (
            <Tile label="Tiempo total" value={formatDuration(activity.elapsed_time_s)} />
          )}
        {cfg.showMaxSpeed && activity.max_speed != null && (
          <Tile
            label={cfg.discipline === "carrera" ? "Ritmo máx" : "Vel. máx"}
            value={
              cfg.discipline === "carrera"
                ? formatIntensity(activity.max_speed, cfg.discipline)
                : formatSpeed(activity.max_speed)
            }
          />
        )}
        {activity.has_heartrate && (
          <>
            <Tile label="FC media" value={formatHR(activity.average_heartrate)} />
            <Tile label="FC máxima" value={formatHR(activity.max_heartrate)} />
          </>
        )}
        {showPower && (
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
        {cfg.cadenceKind != null && cadenceValue != null && (
          <Tile
            label={cadenceLabel(cfg.cadenceKind)}
            value={formatCadence(cadenceValue, cfg.cadenceKind)}
          />
        )}
        {cfg.showSwimLengths && swolfAvg != null && (
          <Tile label="SWOLF medio" value={String(swolfAvg)} />
        )}
        {/* Calorias como tile secundario salvo si ya está como primario en swim */}
        {!cfg.showSwimLengths && cfg.showElevation && activity.calories != null && (
          <Tile label="Calorías" value={formatCalories(activity.calories)} />
        )}
      </section>

      {/* Zonas */}
      {(detail?.hr_zone_buckets?.length || detail?.power_zone_buckets?.length) && (
        <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {detail.hr_zone_buckets && detail.hr_zone_buckets.length > 0 && (
            <ZoneBars
              buckets={detail.hr_zone_buckets}
              kind="hr"
              title="Tiempo en zonas de FC"
            />
          )}
          {cfg.showPower &&
            detail.power_zone_buckets &&
            detail.power_zone_buckets.length > 0 && (
              <ZoneBars
                buckets={detail.power_zone_buckets}
                kind="power"
                title="Tiempo en zonas de potencia"
              />
            )}
        </div>
      )}

      {/* Gráfica de evolución */}
      {detail?.streams && (
        <div className="mb-6">
          <StreamsChart streams={detail.streams} />
        </div>
      )}

      {/* Sección específica por deporte */}
      {cfg.showSwimLengths && swimLengths.length > 0 && (
        <div className="mb-6">
          <SwimLengths rows={swimLengths} />
        </div>
      )}

      {cfg.showSplitsKm && detail?.splits_metric && detail.splits_metric.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-neutral-500">
            Splits por km
          </h3>
          <SplitsTable splits={detail.splits_metric} />
        </div>
      )}

      {cfg.showLaps &&
        detail?.laps &&
        detail.laps.length > 1 &&
        !cfg.showSwimLengths && (
          <div className="mb-6">
            <LapsTable
              laps={detail.laps as LapRow[]}
              discipline={cfg.discipline}
              title={`Vueltas (${detail.laps.length})`}
            />
          </div>
        )}

      {cfg.showBestEfforts && detail?.best_efforts && detail.best_efforts.length > 0 && (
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
