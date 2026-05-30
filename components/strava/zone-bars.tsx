import {
  HR_ZONE_COLORS,
  POWER_ZONE_COLORS,
  totalZoneTime,
  type ZoneBucket,
} from "@/lib/strava/zones";
import { formatDuration } from "@/lib/strava/format";

export function ZoneBars({
  buckets,
  kind,
  title,
}: {
  buckets: ZoneBucket[];
  kind: "hr" | "power";
  title: string;
}) {
  const total = totalZoneTime(buckets);
  if (total <= 0) return null;
  const colors = kind === "hr" ? HR_ZONE_COLORS : POWER_ZONE_COLORS;

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
        <span className="text-xs text-neutral-500">
          Total {formatDuration(total)}
        </span>
      </div>

      {/* Barra apilada total */}
      <div
        className="mb-3 flex h-3 w-full overflow-hidden rounded-full bg-neutral-100"
        role="img"
        aria-label={`Distribución de tiempo en zonas de ${kind === "hr" ? "FC" : "potencia"}`}
      >
        {buckets.map((b, i) => {
          const w = total > 0 ? ((b.time ?? 0) / total) * 100 : 0;
          if (w <= 0) return null;
          return (
            <span
              key={i}
              style={{
                width: `${w}%`,
                backgroundColor: colors[i] ?? colors[colors.length - 1],
              }}
              title={`Z${i + 1}: ${formatDuration(b.time)}`}
            />
          );
        })}
      </div>

      {/* Listado detallado */}
      <ul className="flex flex-col gap-1.5">
        {buckets.map((b, i) => {
          const t = b.time ?? 0;
          const pct = total > 0 ? (t / total) * 100 : 0;
          const color = colors[i] ?? colors[colors.length - 1];
          const rangeLabel =
            b.max === -1
              ? `${b.min}+`
              : `${b.min}–${b.max}`;
          return (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span
                className="inline-block size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: color }}
                aria-hidden
              />
              <span className="w-7 font-semibold text-neutral-700">
                Z{i + 1}
              </span>
              <span className="w-20 tabular-nums text-neutral-500">
                {rangeLabel}
              </span>
              <span className="flex-1">
                <span
                  className="block h-1.5 rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: color,
                    minWidth: pct > 0 ? "4px" : "0",
                  }}
                />
              </span>
              <span className="w-12 text-right tabular-nums text-neutral-700">
                {formatDuration(t)}
              </span>
              <span className="w-10 text-right tabular-nums text-neutral-500">
                {pct.toFixed(0)}%
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
