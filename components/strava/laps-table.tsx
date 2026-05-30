import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPace,
  formatPower,
  formatSpeed,
} from "@/lib/strava/format";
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
    <section className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
      {title && (
        <h3 className="border-b border-neutral-100 px-3 py-2 text-sm font-semibold text-neutral-900">
          {title}
        </h3>
      )}
      <table className="w-full text-sm">
        <thead className="bg-neutral-50/50 text-left text-[10px] uppercase tracking-wide text-neutral-500">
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
        <tbody className="divide-y divide-neutral-100">
          {laps.map((l) => (
            <tr key={l.lap_index} className="hover:bg-neutral-50/50">
              <td className="px-3 py-2 font-medium tabular-nums text-neutral-900">
                {l.lap_index}
              </td>
              <td className="px-3 py-2 tabular-nums text-neutral-700">
                {formatDistance(l.distance)}
              </td>
              <td className="px-3 py-2 tabular-nums text-neutral-700">
                {formatDuration(l.moving_time)}
              </td>
              <td className="px-3 py-2 tabular-nums text-neutral-700">
                {intensityFmt(l.average_speed ?? null)}
              </td>
              <td className="px-3 py-2 tabular-nums text-neutral-700">
                {formatHR(l.average_heartrate ?? null)}
              </td>
              {showPower && (
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatPower(l.average_watts ?? null)}
                </td>
              )}
              <td className="px-3 py-2 text-right tabular-nums text-neutral-700">
                {l.total_elevation_gain != null
                  ? `${l.total_elevation_gain > 0 ? "+" : ""}${Math.round(l.total_elevation_gain)} m`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
