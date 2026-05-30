import Link from "next/link";

import {
  DISCIPLINE_META,
  sportLabel,
  sportToDiscipline,
} from "@/lib/strava/discipline";
import {
  formatCalories,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  intensityLabel,
} from "@/lib/strava/format";

export interface ActivityForCard {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  max_watts: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
}

function Metric({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span
        className={
          emphasis
            ? "text-lg font-semibold tabular-nums text-neutral-900"
            : "text-sm tabular-nums text-neutral-800"
        }
      >
        {value}
      </span>
    </div>
  );
}

export function ActivityCard({
  activity,
  href,
}: {
  activity: ActivityForCard;
  href?: string;
}) {
  const discipline = sportToDiscipline(activity.sport_type);
  const meta = discipline ? DISCIPLINE_META[discipline] : null;
  const showPower = discipline === "ciclismo" && activity.average_watts != null;

  const card = (
    <article className="group flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-neutral-300 hover:shadow-md">
      {/* Header: chip + nombre + hora */}
      <header className="flex items-start gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-xl ${meta?.bg ?? "bg-neutral-100"}`}
          aria-hidden
        >
          {meta?.emoji ?? "🏅"}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta?.bg ?? "bg-neutral-100"} ${meta?.fg ?? "text-neutral-700"}`}
            >
              {sportLabel(activity.sport_type)}
            </span>
            <time className="text-xs text-neutral-500">
              {new Date(activity.start_date_local).toLocaleTimeString("es-ES", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
          <h3 className="truncate text-base font-semibold text-neutral-900">
            {activity.name ?? "Actividad sin nombre"}
          </h3>
        </div>
      </header>

      {/* Métricas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Distancia" value={formatDistance(activity.distance_m)} emphasis />
        <Metric label="Tiempo" value={formatDuration(activity.moving_time_s)} emphasis />
        <Metric
          label={intensityLabel(discipline)}
          value={formatIntensity(activity.average_speed_ms, discipline)}
        />
        <Metric label="Desnivel" value={formatElevation(activity.total_elevation_gain)} />
        {activity.has_heartrate && (
          <>
            <Metric label="FC media" value={formatHR(activity.average_heartrate)} />
            <Metric label="FC máx" value={formatHR(activity.max_heartrate)} />
          </>
        )}
        {showPower && (
          <>
            <Metric label="Potencia" value={formatPower(activity.average_watts)} />
            <Metric label="Pot. máx" value={formatPower(activity.max_watts)} />
          </>
        )}
        {activity.calories != null && (
          <Metric label="Calorías" value={formatCalories(activity.calories)} />
        )}
      </div>
    </article>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {card}
      </Link>
    );
  }
  return card;
}
