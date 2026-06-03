import Link from "next/link";
import { Activity } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import type { MmpPoint } from "@/lib/strava/mmp";

/**
 * Curva MMP (Mean Maximal Power) — server component, SVG inline.
 *
 * Eje X log-scale (log10 de la duración en segundos). Eje Y lineal en watts.
 * Dos paths: `current` (sólido) y opcional `previous` (discontinuo).
 * Cada punto es un anchor `<a>` a la actividad donde se logró el máximo.
 *
 * Si todos los puntos current están a 0W → empty state. Si algún punto está
 * marcado como `degraded` mostramos un banner explicativo.
 */

const WIDTH = 720;
const HEIGHT = 280;
const PAD_LEFT = 48;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

const TICK_LABELS: Array<{ s: number; label: string }> = [
  { s: 5, label: "5s" },
  { s: 30, label: "30s" },
  { s: 60, label: "1m" },
  { s: 300, label: "5m" },
  { s: 1200, label: "20m" },
  { s: 3600, label: "1h" },
];

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function fmtDuration(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}min`;
  return `${(s / 3600).toFixed(s % 3600 === 0 ? 0 : 1)}h`;
}

export function MmpCurveChart({
  current,
  previous,
}: {
  current: MmpPoint[];
  previous?: MmpPoint[];
}) {
  const hasCurrent = current.some((p) => p.max_watts > 0);
  if (!hasCurrent) {
    return (
      <EmptyState
        icon={<Activity className="size-6" aria-hidden />}
        title="Aún no hay datos suficientes"
        description="Sincroniza salidas de ciclismo con potencia para ver tu curva MMP."
      />
    );
  }

  const degraded = current.some((p) => p.degraded);

  // Build domains
  const allPoints = [
    ...current.filter((p) => p.max_watts > 0),
    ...(previous ?? []).filter((p) => p.max_watts > 0),
  ];
  const minDuration = Math.min(...allPoints.map((p) => p.duration_s));
  const maxDuration = Math.max(...allPoints.map((p) => p.duration_s));
  const maxWatts = Math.max(...allPoints.map((p) => p.max_watts));

  const logMin = Math.log10(minDuration);
  const logMax = Math.log10(maxDuration);
  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;

  // Round y-axis up to next 50W
  const yMax = Math.ceil(maxWatts / 50) * 50;

  function xOf(durationS: number): number {
    const t = (Math.log10(durationS) - logMin) / (logMax - logMin || 1);
    return PAD_LEFT + t * innerW;
  }
  function yOf(watts: number): number {
    const t = watts / (yMax || 1);
    return PAD_TOP + innerH - t * innerH;
  }

  function pathFor(points: MmpPoint[]): string {
    const filtered = points.filter((p) => p.max_watts > 0);
    if (filtered.length === 0) return "";
    return filtered
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(p.duration_s).toFixed(1)} ${yOf(p.max_watts).toFixed(1)}`)
      .join(" ");
  }

  const dCurrent = pathFor(current);
  const dPrevious = previous ? pathFor(previous) : "";

  // Y axis ticks (5 lines)
  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(Math.round((yMax / yTickCount) * i));
  }

  return (
    <div className="flex flex-col gap-3">
      {degraded && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          Precisión ≤30s aproximada — streams resampleados a buckets de 30s.
        </p>
      )}

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label="Curva de potencia media máxima sostenida"
      >
        {/* Y grid + labels */}
        {yTicks.map((w, i) => {
          const y = yOf(w);
          return (
            <g key={`y-${i}`}>
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeWidth="0.5"
                strokeDasharray="2 3"
              />
              <text
                x={PAD_LEFT - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--color-fg-subtle)"
              >
                {w}W
              </text>
            </g>
          );
        })}

        {/* X axis */}
        <line
          x1={PAD_LEFT}
          x2={WIDTH - PAD_RIGHT}
          y1={HEIGHT - PAD_BOTTOM}
          y2={HEIGHT - PAD_BOTTOM}
          stroke="var(--color-border)"
          strokeWidth="1"
        />
        {TICK_LABELS.map((t) => {
          if (t.s < minDuration || t.s > maxDuration) return null;
          const x = xOf(t.s);
          return (
            <g key={`x-${t.s}`}>
              <line
                x1={x}
                x2={x}
                y1={HEIGHT - PAD_BOTTOM}
                y2={HEIGHT - PAD_BOTTOM + 4}
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x={x}
                y={HEIGHT - PAD_BOTTOM + 16}
                textAnchor="middle"
                fontSize="10"
                fill="var(--color-fg-subtle)"
              >
                {t.label}
              </text>
            </g>
          );
        })}

        {/* Previous (dashed, muted) */}
        {dPrevious && (
          <path
            d={dPrevious}
            fill="none"
            stroke="var(--color-fg-muted)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.6"
          />
        )}

        {/* Current (solid, brand) */}
        {dCurrent && (
          <path
            d={dCurrent}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="2"
          />
        )}

        {/* Clickable points (current) */}
        {current
          .filter((p) => p.max_watts > 0)
          .map((p) => {
            const cx = xOf(p.duration_s);
            const cy = yOf(p.max_watts);
            const tooltip = `${fmtDuration(p.duration_s)} · ${p.max_watts}W${p.achieved_at ? ` · ${fmtDate(p.achieved_at)}` : ""}`;
            const dot = (
              <circle
                cx={cx}
                cy={cy}
                r="4"
                fill="var(--color-brand)"
                stroke="var(--color-bg)"
                strokeWidth="1.5"
              >
                <title>{tooltip}</title>
              </circle>
            );
            if (p.achieved_in_activity_id == null) {
              return <g key={`pt-${p.duration_s}`}>{dot}</g>;
            }
            return (
              <Link
                key={`pt-${p.duration_s}`}
                href={`/strava/actividad/${p.achieved_in_activity_id}`}
                aria-label={tooltip}
              >
                {dot}
              </Link>
            );
          })}
      </svg>

      <div className="flex items-center gap-4 text-[11px] text-[color:var(--color-fg-muted)]">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-4"
            style={{ backgroundColor: "var(--color-brand)" }}
            aria-hidden
          />
          Actual
        </span>
        {previous && previous.some((p) => p.max_watts > 0) && (
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 border-t border-dashed"
              style={{ borderColor: "var(--color-fg-muted)" }}
              aria-hidden
            />
            Periodo anterior
          </span>
        )}
      </div>
    </div>
  );
}
