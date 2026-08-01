import Link from "next/link";
import { LineChart } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import type { MmpPoint } from "@/lib/strava/mmp";
import type { PdcModel } from "@/lib/strava/power-duration";

/**
 * Curva Power-Duration con modelo Monod-Scherrer superpuesto — server component.
 *
 * - Scatter de los puntos MMP (5s..1h) en eje X log-scale, eje Y watts.
 * - Línea del modelo `P(t) = CP + W'/t` evaluada en 50 puntos log-spaced
 *   entre 60s y 1800s (rango válido del modelo).
 * - Sidebar con CP, W', mFTP, R² y badge de calidad de ajuste.
 * - Banner CTA si `currentFtp` está y el drift modelo↔actual supera ±3%.
 */

const WIDTH = 560;
const HEIGHT = 280;
/**
 * 68 (antes 48). Medido en Geist: «1200W» a 18 unidades ocupa 60.2, y la
 * etiqueta va alineada a la derecha en `PAD_LEFT - 6`. Con 48 se salía del
 * viewBox por la izquierda en cuanto el atleta tiene un pico de sprint ≥950 W.
 */
const PAD_LEFT = 68;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

/**
 * Texto de ejes en UNIDADES DE viewBox, no píxeles. El SVG es `w-full` sobre
 * un viewBox de 560, así que en móvil (columna de ~326 px) la escala real es
 * 0.58: el `fontSize="10"` que había aquí se veía a 5.8 px. A 18 unidades se
 * ve a 10.5 px, que ya es leíble con el móvil en la mano.
 */
const FONT_AXIS = 18;

const TICK_LABELS: Array<{ s: number; label: string }> = [
  { s: 5, label: "5s" },
  { s: 30, label: "30s" },
  { s: 60, label: "1m" },
  { s: 300, label: "5m" },
  { s: 1200, label: "20m" },
  { s: 3600, label: "1h" },
];

const MODEL_T_MIN = 60;
const MODEL_T_MAX = 1800;
const MODEL_SAMPLES = 50;

function fmtDuration(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}min`;
  return `${(s / 3600).toFixed(s % 3600 === 0 ? 0 : 1)}h`;
}

interface Props {
  mmp: MmpPoint[];
  model: PdcModel | null;
  /** FTP actual del atleta (athlete_physiology.ftp_watts) para detectar drift. */
  currentFtp?: number | null;
  /**
   * Disciplina de la curva. Solo cambia los textos de los empty states (bici vs
   * carrera). El modelo matemático es idéntico. Default: "cycling".
   */
  sport?: "cycling" | "running";
}

export function PowerDurationCurve({
  mmp,
  model,
  currentFtp,
  sport = "cycling",
}: Props) {
  const noDataDescription =
    sport === "running"
      ? "No hay carreras con potencia (p. ej. Stryd) en los últimos 90 días."
      : "No hay actividades de ciclismo con potencia en los últimos 90 días.";

  if (!model) {
    return (
      <EmptyState
        icon={<LineChart className="size-6" aria-hidden />}
        title="Modelo no disponible"
        description="Necesitas al menos un esfuerzo máximo de 5min y otro de 20min recientes (no degradados) para modelar tu curva de potencia."
      />
    );
  }

  // Dominios — solo puntos con datos.
  const visible = mmp.filter((p) => p.max_watts > 0);
  if (visible.length === 0) {
    return (
      <EmptyState
        icon={<LineChart className="size-6" aria-hidden />}
        title="Sin datos de potencia"
        description={noDataDescription}
      />
    );
  }

  const minDuration = Math.min(...visible.map((p) => p.duration_s), MODEL_T_MIN);
  const maxDuration = Math.max(...visible.map((p) => p.duration_s), MODEL_T_MAX);
  const maxWatts = Math.max(
    ...visible.map((p) => p.max_watts),
    model.evalAt(MODEL_T_MIN),
  );

  const logMin = Math.log10(minDuration);
  const logMax = Math.log10(maxDuration);
  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yMax = Math.ceil(maxWatts / 50) * 50;

  function xOf(durationS: number): number {
    const t = (Math.log10(durationS) - logMin) / (logMax - logMin || 1);
    return PAD_LEFT + t * innerW;
  }
  function yOf(watts: number): number {
    const t = watts / (yMax || 1);
    return PAD_TOP + innerH - t * innerH;
  }

  // 50 puntos log-spaced para la línea del modelo.
  const modelPathD = (() => {
    const samples: string[] = [];
    const lo = Math.log10(MODEL_T_MIN);
    const hi = Math.log10(MODEL_T_MAX);
    for (let i = 0; i < MODEL_SAMPLES; i++) {
      const lt = lo + ((hi - lo) * i) / (MODEL_SAMPLES - 1);
      const t = Math.pow(10, lt);
      const w = model.evalAt(t);
      samples.push(
        `${i === 0 ? "M" : "L"} ${xOf(t).toFixed(1)} ${yOf(w).toFixed(1)}`,
      );
    }
    return samples.join(" ");
  })();

  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(Math.round((yMax / yTickCount) * i));
  }

  // Drift vs. FTP actual.
  const drift =
    currentFtp != null && currentFtp > 0
      ? (model.mFtp - currentFtp) / currentFtp
      : null;
  const driftPct = drift != null ? Math.round(drift * 100) : null;
  const showDrift = drift != null && Math.abs(drift) > 0.03;

  // Sin fallback hex: los tokens existen siempre, y un fallback solo sirve
  // para que un valor se quede viejo sin que nadie se entere.
  const qualityColor: Record<typeof model.fitQuality, string> = {
    good: "var(--color-success)",
    fair: "var(--color-warning)",
    poor: "var(--color-danger)",
  };
  const qualityLabel: Record<typeof model.fitQuality, string> = {
    good: "Buen ajuste",
    fair: "Ajuste regular",
    poor: "Ajuste débil",
  };

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_220px]">
      <div className="flex flex-col gap-3">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label="Curva de potencia con modelo Monod-Scherrer"
        >
          {/* Y grid */}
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
                  y={y + 6}
                  textAnchor="end"
                  fontSize={FONT_AXIS}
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
                  y={HEIGHT - PAD_BOTTOM + 22}
                  textAnchor="middle"
                  fontSize={FONT_AXIS}
                  fill="var(--color-fg-subtle)"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Línea del modelo */}
          <path
            d={modelPathD}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            opacity="0.7"
          />

          {/* Scatter dots */}
          {visible.map((p) => {
            const cx = xOf(p.duration_s);
            const cy = yOf(p.max_watts);
            const tooltip = `${fmtDuration(p.duration_s)} · ${p.max_watts}W${p.degraded ? " (aprox.)" : ""}`;
            return (
              <circle
                key={`pt-${p.duration_s}`}
                cx={cx}
                cy={cy}
                r="4"
                fill="var(--color-brand)"
                stroke="var(--color-bg)"
                strokeWidth="1.5"
                opacity={p.degraded ? 0.45 : 1}
              >
                <title>{tooltip}</title>
              </circle>
            );
          })}
        </svg>

        <div className="flex items-center gap-4 text-[11px] text-[color:var(--color-fg-muted)]">
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: "var(--color-brand)" }}
              aria-hidden
            />
            MMP medida
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 border-t border-dashed"
              style={{ borderColor: "var(--color-brand)" }}
              aria-hidden
            />
            Modelo CP + W&apos;/t
          </span>
        </div>
      </div>

      {/* Sidebar tarjeta */}
      <aside className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Potencia crítica
          </div>
          <div className="text-2xl font-semibold tabular-nums text-[color:var(--color-fg)]">
            {model.cp}{" "}
            <span className="text-sm font-medium text-[color:var(--color-fg-muted)]">
              W
            </span>
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            W&apos; (anaeróbico)
          </div>
          <div className="text-base font-semibold tabular-nums text-[color:var(--color-fg)]">
            {(model.wPrime / 1000).toFixed(1)}{" "}
            <span className="text-xs font-medium text-[color:var(--color-fg-muted)]">
              kJ
            </span>
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            mFTP (CP × 0.95)
          </div>
          <div className="text-base font-semibold tabular-nums text-[color:var(--color-fg)]">
            {model.mFtp}{" "}
            <span className="text-xs font-medium text-[color:var(--color-fg-muted)]">
              W
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span
            className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
            style={{
              backgroundColor: qualityColor[model.fitQuality],
              color: "white",
            }}
          >
            {qualityLabel[model.fitQuality]}
          </span>
          <span className="text-[11px] text-[color:var(--color-fg-muted)]">
            R² = {model.r2.toFixed(2)}
          </span>
        </div>
        <p className="text-[11px] text-[color:var(--color-fg-subtle)]">
          Calculado sobre {model.pointsUsed} punto
          {model.pointsUsed === 1 ? "" : "s"} (2–20 min, no degradados).
        </p>

        {showDrift && currentFtp != null && (
          <div className="mt-1 flex flex-col gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            <span>
              <strong>Modelado: {model.mFtp}W</strong>{" "}
              <span className="text-amber-700/80 dark:text-amber-400/80">
                (actual: {currentFtp}W {driftPct! > 0 ? "+" : ""}
                {driftPct}%)
              </span>
            </span>
            <Link
              href="/zonas"
              className="font-medium underline-offset-2 hover:underline"
            >
              Actualizar en /zonas →
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
