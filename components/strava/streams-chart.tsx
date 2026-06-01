import { Activity } from "lucide-react";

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
  /** Si la serie es plana en cero hasta cierto punto, no tiene sentido. */
  treatZeroAsMissing?: boolean;
}

const SERIES: SeriesSpec[] = [
  { key: "heartrate", label: "Frecuencia cardiaca", color: "#EF4444", unit: "bpm" },
  { key: "watts", label: "Potencia", color: "#8B5CF6", unit: "W" },
  { key: "velocity_smooth", label: "Velocidad", color: "#10B981", unit: "m/s" },
  { key: "altitude", label: "Altitud", color: "#94A3B8", unit: "m" },
  { key: "cadence", label: "Cadencia", color: "#F59E0B", unit: "rpm" },
];

function safeRound(n: number): string {
  // Evita "-0" cuando el valor está muy cerca de cero.
  const v = Math.round(n);
  return Object.is(v, -0) ? "0" : String(v);
}

interface PanelData {
  spec: SeriesSpec;
  path: string;
  area: string;
  min: number;
  max: number;
}

function buildPanel(
  spec: SeriesSpec,
  values: number[],
  times: number[],
  width: number,
  height: number,
  paddingL: number,
  paddingR: number,
  paddingT: number,
  paddingB: number,
): PanelData | null {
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
  const tMin = times[0];
  const tMax = times[times.length - 1];
  const innerW = width - paddingL - paddingR;
  const innerH = height - paddingT - paddingB;
  const xOf = (t: number) =>
    paddingL + ((t - tMin) / Math.max(tMax - tMin, 1)) * innerW;
  const yOf = (v: number) =>
    paddingT + innerH - ((v - min) / (max - min)) * innerH;

  const path = valid
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`,
    )
    .join(" ");
  // Área debajo de la curva (relleno suave)
  const first = valid[0];
  const last = valid[valid.length - 1];
  const area =
    `M${xOf(first.t).toFixed(1)},${(paddingT + innerH).toFixed(1)} ` +
    valid
      .map(
        (p) =>
          `L${xOf(p.t).toFixed(1)},${yOf(p.v).toFixed(1)}`,
      )
      .join(" ") +
    ` L${xOf(last.t).toFixed(1)},${(paddingT + innerH).toFixed(1)} Z`;

  return { spec, path, area, min, max };
}

export function StreamsChart({ streams }: { streams: CompactStreams }) {
  if (!streams || !streams.sampled_at_s?.length) return null;

  const PANEL_H = 70;
  const PADDING_L = 56;
  const PADDING_R = 16;
  const PADDING_T = 8;
  const PADDING_B = 4;
  const TIME_AXIS_H = 18;
  const width = 720;

  const tMin = streams.sampled_at_s[0];
  const tMax = streams.sampled_at_s[streams.sampled_at_s.length - 1];

  const panels: PanelData[] = [];
  for (const spec of SERIES) {
    const data = streams[spec.key] as number[] | undefined;
    if (!data || data.length === 0) continue;
    const built = buildPanel(
      spec,
      data,
      streams.sampled_at_s,
      width,
      PANEL_H,
      PADDING_L,
      PADDING_R,
      PADDING_T,
      PADDING_B,
    );
    if (built) panels.push(built);
  }
  if (panels.length === 0) return null;

  const totalHeight =
    panels.length * PANEL_H + TIME_AXIS_H + panels.length * 4 /* gap */;

  // Eje X
  const ticks = 4;
  const tStep = (tMax - tMin) / ticks;
  const xAt = (t: number) =>
    PADDING_L + ((t - tMin) / Math.max(tMax - tMin, 1)) * (width - PADDING_L - PADDING_R);

  return (
    <section className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[color:var(--color-fg)]">
        <Activity className="size-4 text-[color:var(--color-fg-muted)]" aria-hidden />
        Evolución de la actividad
      </h3>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${totalHeight}`}
          className="block w-full min-w-[420px]"
          style={{ height: totalHeight }}
          role="img"
          aria-label="Evolución de la actividad por métrica"
        >
          {panels.map((p, i) => {
            const offsetY = i * (PANEL_H + 4);
            return (
              <g key={p.spec.key} transform={`translate(0, ${offsetY})`}>
                {/* Fondo del panel */}
                <rect
                  x={PADDING_L}
                  y={PADDING_T}
                  width={width - PADDING_L - PADDING_R}
                  height={PANEL_H - PADDING_T - PADDING_B}
                  fill={p.spec.color}
                  fillOpacity={0.04}
                  stroke="#E5E7EB"
                  strokeWidth={0.5}
                />

                {/* Línea media */}
                <line
                  x1={PADDING_L}
                  x2={width - PADDING_R}
                  y1={PADDING_T + (PANEL_H - PADDING_T - PADDING_B) / 2}
                  y2={PADDING_T + (PANEL_H - PADDING_T - PADDING_B) / 2}
                  stroke="#E5E7EB"
                  strokeDasharray="2 3"
                  strokeWidth={0.5}
                />

                {/* Etiqueta de la serie */}
                <text
                  x={8}
                  y={PADDING_T + 12}
                  fontSize="10"
                  fontWeight="600"
                  fill={p.spec.color}
                >
                  {p.spec.label}
                </text>
                <text
                  x={8}
                  y={PADDING_T + 24}
                  fontSize="9"
                  fill="#94A3B8"
                >
                  {p.spec.unit}
                </text>

                {/* Valor máx y mín (con padding) */}
                <text
                  x={PADDING_L - 4}
                  y={PADDING_T + 10}
                  textAnchor="end"
                  fontSize="9"
                  fill={p.spec.color}
                  fontWeight="600"
                >
                  {safeRound(p.max)}
                </text>
                <text
                  x={PADDING_L - 4}
                  y={PANEL_H - PADDING_B - 2}
                  textAnchor="end"
                  fontSize="9"
                  fill="#94A3B8"
                >
                  {safeRound(p.min)}
                </text>

                {/* Área suave */}
                <path d={p.area} fill={p.spec.color} fillOpacity={0.12} />
                {/* Línea */}
                <path
                  d={p.path}
                  fill="none"
                  stroke={p.spec.color}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          {/* Eje X de tiempo bajo el último panel */}
          <g transform={`translate(0, ${panels.length * (PANEL_H + 4)})`}>
            <line
              x1={PADDING_L}
              x2={width - PADDING_R}
              y1={0}
              y2={0}
              stroke="#E5E7EB"
              strokeWidth={1}
            />
            {Array.from({ length: ticks + 1 }, (_, i) => {
              const t = tMin + i * tStep;
              return (
                <g key={i}>
                  <line
                    x1={xAt(t)}
                    x2={xAt(t)}
                    y1={0}
                    y2={4}
                    stroke="#CBD5E1"
                    strokeWidth={1}
                  />
                  <text
                    x={xAt(t)}
                    y={14}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#64748B"
                  >
                    {formatDuration(t)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <p className="mt-2 text-[10px] text-[color:var(--color-fg-muted)]">
        Cada panel tiene su propia escala. Bucket de muestreo: {streams.bucket_s}s.
      </p>
    </section>
  );
}
