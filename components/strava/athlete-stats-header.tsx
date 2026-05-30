import { formatDistance, formatDuration } from "@/lib/strava/format";

interface PeriodTotals {
  count?: number;
  distance?: number;
  moving_time?: number;
  elevation_gain?: number;
}

export interface AthleteStats {
  recent_run_totals?: PeriodTotals;
  recent_ride_totals?: PeriodTotals;
  recent_swim_totals?: PeriodTotals;
  ytd_run_totals?: PeriodTotals;
  ytd_ride_totals?: PeriodTotals;
  ytd_swim_totals?: PeriodTotals;
  all_run_totals?: PeriodTotals;
  all_ride_totals?: PeriodTotals;
  all_swim_totals?: PeriodTotals;
  biggest_ride_distance?: number | null;
  biggest_climb_elevation_gain?: number | null;
}

function sumPeriod(
  stats: AthleteStats | null | undefined,
  period: "recent" | "ytd" | "all",
): { distance: number; time: number; elev: number; count: number } {
  if (!stats) return { distance: 0, time: 0, elev: 0, count: 0 };
  const k = (
    sport: "run" | "ride" | "swim",
  ): keyof AthleteStats => `${period}_${sport}_totals` as keyof AthleteStats;
  const get = (sport: "run" | "ride" | "swim") =>
    (stats[k(sport)] as PeriodTotals | undefined) ?? {};
  const r = get("run");
  const c = get("ride");
  const s = get("swim");
  return {
    distance: (r.distance ?? 0) + (c.distance ?? 0) + (s.distance ?? 0),
    time: (r.moving_time ?? 0) + (c.moving_time ?? 0) + (s.moving_time ?? 0),
    elev:
      (r.elevation_gain ?? 0) +
      (c.elevation_gain ?? 0) +
      (s.elevation_gain ?? 0),
    count: (r.count ?? 0) + (c.count ?? 0) + (s.count ?? 0),
  };
}

export function AthleteStatsHeader({
  stats,
}: {
  stats: AthleteStats | null;
}) {
  if (!stats) return null;
  const ytd = sumPeriod(stats, "ytd");
  const recent = sumPeriod(stats, "recent");
  const all = sumPeriod(stats, "all");

  return (
    <section className="rounded-xl border border-neutral-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-neutral-900">
        Tus totales
      </h2>
      <div className="grid grid-cols-3 gap-3">
        <Period title="4 sem" data={recent} />
        <Period title="Año" data={ytd} />
        <Period title="Total" data={all} />
      </div>
      {(stats.biggest_ride_distance || stats.biggest_climb_elevation_gain) && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-orange-100 pt-3 text-xs text-neutral-600">
          {stats.biggest_ride_distance != null && (
            <span>
              🚴 Ruta más larga:{" "}
              <strong>{formatDistance(stats.biggest_ride_distance)}</strong>
            </span>
          )}
          {stats.biggest_climb_elevation_gain != null && (
            <span>
              ⛰️ Mayor subida:{" "}
              <strong>{Math.round(stats.biggest_climb_elevation_gain)} m</strong>
            </span>
          )}
        </div>
      )}
    </section>
  );
}

function Period({
  title,
  data,
}: {
  title: string;
  data: { distance: number; time: number; elev: number; count: number };
}) {
  return (
    <div className="flex flex-col rounded-lg bg-white/60 px-3 py-2">
      <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        {title}
      </span>
      <span className="text-lg font-semibold tabular-nums text-neutral-900">
        {formatDistance(data.distance)}
      </span>
      <span className="text-[11px] tabular-nums text-neutral-600">
        {formatDuration(data.time)} · {data.count} ent.
      </span>
    </div>
  );
}
