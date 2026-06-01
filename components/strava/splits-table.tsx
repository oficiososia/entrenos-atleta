import {
  formatDistance,
  formatElevationDelta,
  formatHR,
  formatPace,
  formatTimePrecise,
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
    <section className="overflow-x-auto rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm">
      <table className="w-full text-sm">
        <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-left text-[10px] uppercase tracking-wide text-[color:var(--color-fg-muted)]">
          <tr>
            <th className="px-3 py-2 font-medium">Km</th>
            <th className="px-3 py-2 font-medium">Tiempo</th>
            <th className="px-3 py-2 font-medium">Ritmo</th>
            <th className="px-3 py-2 font-medium">FC</th>
            <th className="px-3 py-2 font-medium text-right">+ elev</th>
            <th className="px-3 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--color-border-subtle)]">
          {splits.map((s) => {
            const widthPct = (s.average_speed / maxSpeed) * 100;
            return (
              <tr
                key={s.split}
                className="transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
              >
                <td className="px-3 py-2 font-medium tabular-nums text-[color:var(--color-fg)]">
                  {s.split}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatTimePrecise(s.moving_time)}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatPace(s.average_speed)}
                </td>
                <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatHR(s.average_heartrate ?? null)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-[color:var(--color-fg-muted)]">
                  {formatElevationDelta(s.elevation_difference ?? null)}
                </td>
                <td className="px-3 py-2">
                  <div className="h-1.5 w-24 rounded-full bg-[color:var(--color-surface-2)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: "var(--zone-3)",
                      }}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-[color:var(--color-border-subtle)] px-3 py-2 text-[10px] text-[color:var(--color-fg-muted)]">
        Barra: velocidad relativa al km más rápido ·{" "}
        {formatDistance(splits.reduce((s, x) => s + x.distance, 0))} total
      </p>
    </section>
  );
}
