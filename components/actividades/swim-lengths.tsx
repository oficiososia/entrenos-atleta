import {
  formatPaceFromSec,
  formatTimePrecise,
} from "@/lib/actividades/format";
import type { SwimLengthRow } from "@/lib/actividades/swim";

export function SwimLengths({ rows }: { rows: SwimLengthRow[] }) {
  if (!rows || rows.length === 0) return null;
  const validSwolf = rows.map((r) => r.swolf).filter((v): v is number => v != null);
  const minSwolf = validSwolf.length ? Math.min(...validSwolf) : 0;
  const maxSwolf = validSwolf.length ? Math.max(...validSwolf) : 0;
  const range = Math.max(maxSwolf - minSwolf, 1);

  return (
    <section>
      <h3 className="mb-2 px-1 text-sm font-semibold text-[color:var(--color-fg)] sm:hidden">
        Largos
      </h3>

      {/* Mobile: cards */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {rows.map((r) => {
          const pctSwolf =
            r.swolf != null
              ? ((r.swolf - minSwolf) / range) * 100
              : 0;
          return (
            <li
              key={r.index}
              className="min-h-[44px] rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 shadow-sm"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium tabular-nums text-[color:var(--color-fg)]">
                  Largo {r.index}
                </span>
                <div className="flex items-baseline gap-3 text-xs tabular-nums text-[color:var(--color-fg-muted)]">
                  <span>{formatPaceFromSec(r.pace_per_100m)}</span>
                  <span>SWOLF {r.swolf ?? "—"}</span>
                </div>
              </div>
              <div className="mt-1 text-[11px] tabular-nums text-[color:var(--color-fg-subtle)]">
                {r.strokes ?? "—"} brazadas · {formatTimePrecise(r.moving_time)}
              </div>
              {r.swolf != null && (
                <div className="mt-2 h-1.5 w-full rounded-full bg-[color:var(--color-surface-2)]">
                  <div
                    // Magnitud (eficiencia SWOLF relativa), no intensidad: va
                    // en el neutro de datos. Era `bg-sky-500`, el color viejo
                    // de natación — teñir una barra de «cuánto» con el color
                    // del deporte la hacía parecer una escala de zona.
                    className="h-full rounded-full bg-data-bar"
                    style={{ width: `${100 - pctSwolf}%` }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Desktop: tabla */}
      <div className="hidden overflow-x-auto rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-sm sm:block">
        <h3 className="border-b border-[color:var(--color-border-subtle)] px-3 py-2 text-sm font-semibold text-[color:var(--color-fg)]">
          Largos
        </h3>
        <table className="w-full text-sm">
          <thead className="bg-[color:var(--color-surface-2)] text-left text-[10px] uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            <tr>
              <th className="px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Tiempo</th>
              <th className="px-3 py-2 font-medium">Ritmo</th>
              <th className="px-3 py-2 font-medium">Brazadas</th>
              <th className="px-3 py-2 font-medium">SWOLF</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--color-border-subtle)]">
            {rows.map((r) => {
              const pctSwolf =
                r.swolf != null
                  ? ((r.swolf - minSwolf) / range) * 100
                  : 0;
              return (
                <tr
                  key={r.index}
                  className="transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
                >
                  <td className="px-3 py-2 font-medium tabular-nums text-[color:var(--color-fg)]">
                    {r.index}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                    {formatTimePrecise(r.moving_time)}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                    {formatPaceFromSec(r.pace_per_100m)}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                    {r.strokes ?? "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-[color:var(--color-fg-muted)]">
                    {r.swolf ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    {r.swolf != null && (
                      <div className="h-1.5 w-24 rounded-full bg-[color:var(--color-surface-2)]">
                        <div
                          className="h-full rounded-full bg-sky-500"
                          style={{ width: `${100 - pctSwolf}%` }}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="border-t border-[color:var(--color-border-subtle)] px-3 py-2 text-[10px] text-[color:var(--color-fg-muted)]">
          SWOLF = segundos por largo + brazadas. Más bajo = más eficiente. Barra:
          relativa al mejor largo.
        </p>
      </div>

      <p className="mt-2 px-1 text-[10px] text-[color:var(--color-fg-muted)] sm:hidden">
        SWOLF = segundos por largo + brazadas. Más bajo = más eficiente. Barra:
        relativa al mejor largo.
      </p>
    </section>
  );
}
