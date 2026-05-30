import { DISCIPLINE_META, sportToDiscipline } from "@/lib/strava/discipline";
import { formatDistance, formatDuration } from "@/lib/strava/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";

export interface ActivityForSummary {
  start_date_local: string;
  sport_type: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
}

/**
 * Devuelve el inicio (lunes 00:00 local) de la semana ISO de la fecha dada.
 */
function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 dom .. 6 sab
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

interface PerDisciplineTotals {
  count: number;
  time_s: number;
  distance_m: number;
}

export function WeeklySummary({
  activities,
  weekRef,
}: {
  activities: ActivityForSummary[];
  weekRef?: Date;
}) {
  const ref = weekRef ?? new Date();
  const weekStart = startOfWeek(ref);
  const nextWeek = new Date(weekStart);
  nextWeek.setDate(weekStart.getDate() + 7);

  const inWeek = activities.filter((a) => {
    const d = new Date(a.start_date_local);
    return d >= weekStart && d < nextWeek;
  });

  const byDiscipline = new Map<DisciplineCode, PerDisciplineTotals>();
  let totalCount = 0;
  let totalTime = 0;
  let totalElev = 0;

  for (const a of inWeek) {
    totalCount++;
    totalTime += a.moving_time_s ?? 0;
    totalElev += a.total_elevation_gain ?? 0;
    const disc = sportToDiscipline(a.sport_type);
    if (!disc) continue;
    const acc = byDiscipline.get(disc) ?? { count: 0, time_s: 0, distance_m: 0 };
    acc.count++;
    acc.time_s += a.moving_time_s ?? 0;
    acc.distance_m += a.distance_m ?? 0;
    byDiscipline.set(disc, acc);
  }

  if (totalCount === 0) {
    return (
      <section className="rounded-xl border border-dashed border-neutral-200 bg-white p-4 text-sm text-neutral-500">
        Aún no tienes actividades esta semana. Cuando subas alguna a Strava
        aparecerá aquí.
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-neutral-900">Esta semana</h2>
        <span className="text-xs text-neutral-500">
          {weekStart.toLocaleDateString("es-ES", { day: "numeric", month: "short" })}{" "}
          –{" "}
          {new Date(nextWeek.getTime() - 1).toLocaleDateString("es-ES", {
            day: "numeric",
            month: "short",
          })}
        </span>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-3">
        <Stat label="Entrenos" value={String(totalCount)} />
        <Stat label="Tiempo" value={formatDuration(totalTime)} />
        <Stat label="Desnivel" value={`${Math.round(totalElev)} m`} />
      </div>

      <ul className="flex flex-col divide-y divide-neutral-100">
        {Array.from(byDiscipline.entries()).map(([disc, t]) => {
          const meta = DISCIPLINE_META[disc];
          return (
            <li key={disc} className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2">
                <span className="text-base" aria-hidden>
                  {meta.emoji}
                </span>
                <span className="text-sm text-neutral-700">{meta.label}</span>
                <span className="text-xs text-neutral-500">×{t.count}</span>
              </div>
              <div className="flex items-center gap-3 text-xs tabular-nums text-neutral-700">
                <span>{formatDistance(t.distance_m)}</span>
                <span className="text-neutral-300">·</span>
                <span>{formatDuration(t.time_s)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <span className="text-base font-semibold tabular-nums text-neutral-900">
        {value}
      </span>
    </div>
  );
}
