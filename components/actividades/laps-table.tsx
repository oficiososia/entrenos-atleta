import {
  formatDistance,
  formatElevationDelta,
  formatHR,
  formatPace,
  formatPower,
  formatSpeed,
  formatTimePrecise,
} from "@/lib/actividades/format";
import type { DisciplineCode } from "@/lib/workouts/stringify";

export interface LapRow {
  lap_index: number;
  name?: string | null;
  distance: number;
  moving_time: number;
  average_speed?: number | null;
  average_heartrate?: number | null;
  average_cadence?: number | null;
  average_watts?: number | null;
  total_elevation_gain?: number | null;
}

export function LapsTable({
  laps,
  discipline,
  title,
}: {
  laps: LapRow[];
  discipline: DisciplineCode | null;
  title?: string;
}) {
  if (!laps || laps.length === 0) return null;
  const showPower = discipline === "ciclismo";
  const intensityFmt =
    discipline === "carrera"
      ? formatPace
      : discipline === "ciclismo"
        ? formatSpeed
        : formatSpeed;

  return (
    <section>
      {title && (
        <h3 className="mb-2 px-1 text-sm font-semibold text-[color:var(--color-fg)] sm:hidden">
          {title}
        </h3>
      )}

      {/* Mobile: cards */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {laps.map((l) => {
          const elev = formatElevationDelta(l.total_elevation_gain ?? null);
          return (
            <li
              key={l.lap_index}
              className="min-h-[44px] rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 shadow-sm"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium tabular-nums text-[color:var(--color-fg)]">
                  Lap {l.lap_index}
                </span>
                <div className="flex items-baseline gap-3 text-xs tabular-nums text-[color:var(--color-fg-muted)]">
                  <span>{intensityFmt(l.average_speed ?? null)}</span>
                  <span>FC {formatHR(l.average_heartrate ?? null)}</span>
                </div>
              </div>
              <div className="mt-1 text-[11px] tabular-nums text-[color:var(--color-fg-subtle)]">
                {formatDistance(l.distance)} · {formatTimePrecise(l.moving_time)}
                {elev && elev !== "—" ? ` · ${elev} elev` : ""}
              </div>
              {showPower && (
                <div className="mt-1 text-[11px] tabular-nums text-[color:var(--color-fg-subtle)]">
                  Pot: {formatPower(l.average_watts ?? null)}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Desktop: tabla */}
      <div className="hidden overflow-x-auto rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm sm:block">
        {title && (
          <h3 className="border-b border-[color:var(--color-border-subtle)] px-3 py-2 text-sm font-semibold text-[color:var(--color-fg)]">
            {title}
          </h3>
        )}
        <table className="w-full text-sm">
          <thead className="bg-[color:var(--color-surface-2)] text-left text-[10px] uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            <tr>
              <th className="px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Distancia</th>
              <th className="px-3 py-2 font-medium">Tiempo</th>
              <th className="px-3 py-2 font-medium">
                {discipline === "carrera" ? "Ritmo" : "Vel."}
              </th>
              <th className="px-3 py-2 font-medium">FC</th>
              {showPower && <th className="px-3 py-2 font-medium">Pot.</th>}
              <th className="px-3 py-2 font-medium text-right">+ elev</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--color-border-subtle)]">
            {laps.map((l) => (
              <tr
                key={l.lap_index}
                className="transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
              >
                <td className="px-3 py-2 font-medium tabular-nums text-[color:var(--color-fg)]">
                  {l.lap_index}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatDistance(l.distance)}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatTimePrecise(l.moving_time)}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {intensityFmt(l.average_speed ?? null)}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatHR(l.average_heartrate ?? null)}
                </td>
                {showPower && (
                  <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                    {formatPower(l.average_watts ?? null)}
                  </td>
                )}
                <td className="px-3 py-2 text-right tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatElevationDelta(l.total_elevation_gain ?? null)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
