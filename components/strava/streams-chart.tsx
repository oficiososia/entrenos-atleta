import { formatDuration } from "@/lib/strava/format";

export interface CompactStreams {
  bucket_s: number;
  sampled_at_s: number[];
  heartrate?: number[];
  watts?: number[];
  velocity_smooth?: number[];
  altitude?: number[];
  cadence?: number[];
  grade_smooth?: number[];
}

interface SeriesSpec {
  key: keyof Omit<CompactStreams, "bucket_s" | "sampled_at_s">;
  label: string;
  color: string;
  unit: string;
}

const COMMON_SERIES: SeriesSpec[] = [
  { key: "heartrate", label: "FC", color: "#EF4444", unit: "bpm" },
  { key: "watts", label: "Potencia", color: "#8B5CF6", unit: "W" },
  { key: "altitude", label: "Altitud", color: "#94A3B8", unit: "m" },
];

function buildPath(
  values: number[],
  times: number[],
  width: number,
  height: number,
  padding: number,
): { path: string; min: number; max: number } | null {
  const valid: { t: number; v: number }[] = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (typeof v === "number" && !Number.isNaN(v)) {
      valid.push({ t: times[i], v });
    }
  }
  if (valid.length < 2) return null;

  let min = Infinity;
  let max = -Infinity;
  for (const p of valid) {
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
  }
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const tMin = valid[0].t;
  const tMax = valid[valid.length - 1].t;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const xOf = (t: number) =>
    padding + ((t - tMin) / Math.max(tMax - tMin, 1)) * innerW;
  const yOf = (v: number) =>
    padding + innerH - ((v - min) / (max - min)) * innerH;

  const path = valid
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`)
    .join(" ");
  return { path, min, max };
}

export function StreamsChart({ streams }: { streams: CompactStreams }) {
  if (!streams || !streams.sampled_at_s?.length) return null;

  const width = 720;
  const height = 220;
  const padding = 28;
  const tMin = streams.sampled_at_s[0];
  const tMax = streams.sampled_at_s[streams.sampled_at_s.length - 1];

  const present = COMMON_SERIES.filter(
    (s) => Array.isArray(streams[s.key]) && (streams[s.key] as number[]).length > 0,
  );
  if (present.length === 0) return null;

  // Etiquetas de tiempo en eje X
  const ticks = 4;
  const tStep = (tMax - tMin) / ticks;

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold text-neutral-900">Evolución</h3>
        <ul className="flex flex-wrap items-center gap-3 text-xs text-neutral-600">
          {present.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-3 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-[220px] w-full min-w-[420px]"
          role="img"
          aria-label="Evolución de la actividad"
        >
          {/* Cuadrícula horizontal */}
          {[0.25, 0.5, 0.75].map((p) => (
            <line
              key={p}
              x1={padding}
              x2={width - padding}
              y1={padding + (height - padding * 2) * p}
              y2={padding + (height - padding * 2) * p}
              stroke="#E5E7EB"
              strokeWidth={1}
            />
          ))}

          {/* Series */}
          {present.map((s) => {
            const data = streams[s.key] as number[];
            const built = buildPath(
              data,
              streams.sampled_at_s,
              width,
              height,
              padding,
            );
            if (!built) return null;
            return (
              <g key={s.key}>
                <path
                  d={built.path}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Min/max en eje Y a la izquierda */}
                <text
                  x={padding - 4}
                  y={padding + 10}
                  textAnchor="end"
                  fontSize="9"
                  fill={s.color}
                >
                  {Math.round(built.max)}
                </text>
                <text
                  x={padding - 4}
                  y={height - padding - 2}
                  textAnchor="end"
                  fontSize="9"
                  fill={s.color}
                >
                  {Math.round(built.min)}
                </text>
              </g>
            );
          })}

          {/* Eje X: tiempos */}
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const t = tMin + i * tStep;
            const x = padding + ((t - tMin) / Math.max(tMax - tMin, 1)) * (width - padding * 2);
            return (
              <text
                key={i}
                x={x}
                y={height - 8}
                textAnchor="middle"
                fontSize="9"
                fill="#64748B"
              >
                {formatDuration(t)}
              </text>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
