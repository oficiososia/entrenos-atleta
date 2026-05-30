import { formatDuration } from "@/lib/strava/format";
import type { SwimLengthRow } from "@/lib/strava/swim";

function formatPaceSec(secPer100: number | null): string {
  if (secPer100 == null || !Number.isFinite(secPer100)) return "—";
  const min = Math.floor(secPer100 / 60);
  const sec = Math.round(secPer100 % 60);
  return `${min}:${String(sec).padStart(2, "0")}/100m`;
}

export function SwimLengths({ rows }: { rows: SwimLengthRow[] }) {
  if (!rows || rows.length === 0) return null;
  const validSwolf = rows.map((r) => r.swolf).filter((v): v is number => v != null);
  const minSwolf = validSwolf.length ? Math.min(...validSwolf) : 0;
  const maxSwolf = validSwolf.length ? Math.max(...validSwolf) : 0;
  const range = Math.max(maxSwolf - minSwolf, 1);

  return (
    <section className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
      <h3 className="border-b border-neutral-100 px-3 py-2 text-sm font-semibold text-neutral-900">
        Largos
      </h3>
      <table className="w-full text-sm">
        <thead className="bg-neutral-50/50 text-left text-[10px] uppercase tracking-wide text-neutral-500">
          <tr>
            <th className="px-3 py-2 font-medium">#</th>
            <th className="px-3 py-2 font-medium">Tiempo</th>
            <th className="px-3 py-2 font-medium">Ritmo</th>
            <th className="px-3 py-2 font-medium">Brazadas</th>
            <th className="px-3 py-2 font-medium">SWOLF</th>
            <th className="px-3 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {rows.map((r) => {
            const pctSwolf =
              r.swolf != null
                ? ((r.swolf - minSwolf) / range) * 100
                : 0;
            return (
              <tr key={r.index} className="hover:bg-neutral-50/50">
                <td className="px-3 py-2 font-medium tabular-nums text-neutral-900">
                  {r.index}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatDuration(Math.round(r.moving_time))}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {formatPaceSec(r.pace_per_100m)}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {r.strokes ?? "—"}
                </td>
                <td className="px-3 py-2 tabular-nums text-neutral-700">
                  {r.swolf ?? "—"}
                </td>
                <td className="px-3 py-2">
                  {r.swolf != null && (
                    <div className="h-1.5 w-24 rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full bg-sky-400"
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
      <p className="border-t border-neutral-100 px-3 py-2 text-[10px] text-neutral-500">
        SWOLF = segundos por largo + brazadas. Más bajo = más eficiente. Barra:
        relativa al mejor largo.
      </p>
    </section>
  );
}
