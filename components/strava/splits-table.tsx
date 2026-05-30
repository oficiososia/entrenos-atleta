import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPace,
} from "@/lib/strava/format";

export interface SplitMetric {
  split: number;
  distance: number;
  elapsed_time: number;
  moving_time: number;
  average_speed: number;
  average_heartrate?: number | null;
  elevation_difference?: number | null;
  pace_zone?: number;
}

export function SplitsTable({ splits }: { splits: SplitMetric[] }) {
  if (!splits || splits.length === 0) return null;

  const maxSpeed = Math.max(...splits.map((s) => s.average_speed));

  return (
    <section className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="border-b border-neutral-200 bg-neutral-50/50 text-left text-[10px] uppercase tracking-wide text-neutral-500">
          <tr>
            <th className="px-3 py-2 font-medium">Km</th>
            <th className="px-3 py-2 font-medium">Tiempo</th>
            <th className="px-3 py-2 font-medium">Ritmo</th>
            <th className="px-3 py-2 font-medium">FC</th>
            <th className="px-3 py-2 font-medium text-right">+ elev</th>
            <th className="px-3 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {splits.map((s) => {
            const widthPct = (s.average_speed / maxSpeed) * 100;
            return (
              <tr key={s.split} className="hover:bg-neutral-50/50">
                <td className="px-3 py-2 font-medium tabular-nums text-neutral-900">
                  {s.split}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatDuration(s.moving_time)}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatPace(s.average_speed)}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatHR(s.average_heartrate ?? null)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-neutral-700">
                  {s.elevation_difference != null
                    ? `${s.elevation_difference > 0 ? "+" : ""}${Math.round(s.elevation_difference)} m`
                    : "—"}
                </td>
                <td className="px-3 py-2">
                  <div className="h-1.5 w-24 rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-neutral-100 px-3 py-2 text-[10px] text-neutral-500">
        Barra: velocidad relativa al km más rápido ·{" "}
        {formatDistance(splits.reduce((s, x) => s + x.distance, 0))} total
      </p>
    </section>
  );
}
