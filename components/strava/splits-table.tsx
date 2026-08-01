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
    <section>
      {/* Mobile: cards */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {splits.map((s) => {
          const widthPct = (s.average_speed / maxSpeed) * 100;
          const elev = formatElevationDelta(s.elevation_difference ?? null);
          return (
            <li
              key={s.split}
              className="min-h-[44px] rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 shadow-sm"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium tabular-nums text-[color:var(--color-fg)]">
                  Km {s.split}
                </span>
                <div className="flex items-baseline gap-3 text-xs tabular-nums text-[color:var(--color-fg-muted)]">
                  <span>{formatPace(s.average_speed)}</span>
                  <span>FC {formatHR(s.average_heartrate ?? null)}</span>
                </div>
              </div>
              <div className="mt-1 text-[11px] tabular-nums text-[color:var(--color-fg-subtle)]">
                Tiempo: {formatTimePrecise(s.moving_time)}
                {elev && elev !== "—" ? ` · ${elev} elev` : ""}
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[color:var(--color-surface-2)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${widthPct}%`,
                    // Barra de MAGNITUD (largo relativo del parcial), no de
                    // intensidad: va en el neutro de datos. Antes usaba color
                    // de zona, que además ya no existe tras unificar la paleta
                    // con la app del entrenador — se pintaba negro en silencio.
                    backgroundColor: "var(--data-bar)",
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Desktop: tabla */}
      <div className="hidden overflow-x-auto rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm sm:block">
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
                          // Mismo caso que la vista compacta de arriba: es
                          // magnitud, no intensidad → neutro de datos.
                          backgroundColor: "var(--data-bar)",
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
      </div>

      <p className="mt-2 px-1 text-[10px] text-[color:var(--color-fg-muted)] sm:hidden">
        Barra: velocidad relativa al km más rápido ·{" "}
        {formatDistance(splits.reduce((s, x) => s + x.distance, 0))} total
      </p>
    </section>
  );
}
