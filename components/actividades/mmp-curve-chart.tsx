// Adaptado de lo que fue entrenos-online/components/strava/mmp-curve-chart.tsx (allí ya no existe): mismo gráfico y mismos datos, con los tokens visuales de esta app. Ya no es un espejo: se mantiene solo aquí.
import Link from "next/link";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Activity } from "lucide-react";

import { cn } from "@/lib/utils";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { EmptyState } from "@/components/ui/empty-state";
import { EtiquetaDeGrafica, pct } from "@/components/ui/etiqueta-de-grafica";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import type { MmpPoint } from "@/lib/actividades/mmp";

import styles from "./actividades.module.css";

/**
 * Curva MMP (Mean Maximal Power) — server component, SVG inline.
 *
 * Eje X log-scale (log10 de la duración en segundos). Eje Y lineal en watts.
 * Dos paths: `current` (sólido) y opcional `previous` (discontinuo).
 * Cada punto es un anchor `<a>` a la actividad donde se logró el máximo.
 *
 * Si todos los puntos current están a 0W → empty state. Si algún punto está
 * marcado como `degraded` mostramos un banner explicativo.
 *
 * Movimiento (fase 4B): la primera vez que se ve, la curva actual se dibuja y
 * la anterior (discontinua) y los puntos aparecen (`EntradaDeGrafica`, el
 * envoltorio de cliente: este sigue siendo de servidor).
 */

const WIDTH = 720;
const HEIGHT = 280;
const PAD_LEFT = 48;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

const TICK_LABELS: Array<{ s: number; label: string }> = [
  { s: 1, label: "1s" },
  { s: 2, label: "2s" },
  { s: 3, label: "3s" },
  { s: 5, label: "5s" },
  { s: 30, label: "30s" },
  { s: 60, label: "1m" },
  { s: 300, label: "5m" },
  { s: 600, label: "10m" },
  { s: 1200, label: "20m" },
  { s: 1800, label: "30m" },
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
  emptyDescription = "Cuando tengas salidas en bici con potencia, aquí verás tu curva MMP.",
}: {
  current: MmpPoint[];
  previous?: MmpPoint[];
  /** Texto del empty state (bici por defecto; carrera pasa el suyo). */
  emptyDescription?: string;
}) {
  const hasCurrent = current.some((p) => p.max_watts > 0);
  if (!hasCurrent) {
    return (
      <EmptyState
        icon={<Activity className="size-6" aria-hidden />}
        title="Aún no hay datos suficientes"
        description={emptyDescription}
      />
    );
  }

  // Mostramos warning si algún punto viene de streams con bucket_s > 1
  // (actividades sincronizadas antes del cambio a resolución 1s).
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

  /**
   * Construye un path SVG con interpolación monotone cubic (Fritsch-Carlson).
   * Produce una curva suave sin oscilaciones.
   */
  function pathFor(points: MmpPoint[]): string {
    const pts = points
      .filter((p) => p.max_watts > 0)
      .map((p) => [xOf(p.duration_s), yOf(p.max_watts)] as [number, number]);
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;

    // Monotone cubic — compute tangents using Fritsch-Carlson method.
    const n = pts.length;
    const dx = new Array<number>(n - 1);
    const dy = new Array<number>(n - 1);
    const slope = new Array<number>(n - 1);
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1][0] - pts[i][0];
      dy[i] = pts[i + 1][1] - pts[i][1];
      slope[i] = dy[i] / dx[i];
    }

    // Tangent at each point.
    const m = new Array<number>(n);
    m[0] = slope[0];
    m[n - 1] = slope[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (slope[i - 1] * slope[i] <= 0) {
        m[i] = 0;
      } else {
        m[i] = (slope[i - 1] + slope[i]) / 2;
      }
    }

    // Enforce monotonicity.
    for (let i = 0; i < n - 1; i++) {
      if (Math.abs(slope[i]) < 1e-9) {
        m[i] = m[i + 1] = 0;
      } else {
        const alpha = m[i] / slope[i];
        const beta = m[i + 1] / slope[i];
        const mag = alpha * alpha + beta * beta;
        if (mag > 9) {
          const tau = 3 / Math.sqrt(mag);
          m[i] = tau * alpha * slope[i];
          m[i + 1] = tau * beta * slope[i];
        }
      }
    }

    // Build cubic bezier path.
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const x0 = pts[i][0], y0 = pts[i][1];
      const x1 = pts[i + 1][0], y1 = pts[i + 1][1];
      const t = dx[i] / 3;
      const cx1 = x0 + t;
      const cy1 = y0 + m[i] * t;
      const cx2 = x1 - t;
      const cy2 = y1 - m[i + 1] * t;
      d += ` C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
    return d;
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
    /* Techo de 760px sobre el BLOQUE entero (aviso de resolución incluido) y no
     * solo sobre el SVG: el aviso es el pie de la gráfica, y una línea de texto
     * que se estirase 400px más allá del dibujo al que acompaña se leería como
     * dos piezas distintas. El porqué del techo —esta gráfica escala uniforme,
     * así que crecer de ancho le crece también la altura y la tipografía, que
     * van en unidades de viewBox— está en `actividades.module.css`. */
    <EntradaDeGrafica className={cn("flex flex-col gap-3", styles.grafica)}>
      {degraded && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          Algunas actividades tienen streams con menor resolución — re-sincroniza para mayor precisión.
        </p>
      )}

      {/* Los ejes van en HTML encima (`EtiquetaDeGrafica`): con 10 unidades de
          un viewBox de 720 salían a 4,5 px en el móvil (QA 9-nov, X-02). */}
      <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block w-full"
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
            </g>
          );
        })}

        {/* Previous (dashed, muted) */}
        {dPrevious && (
          <path
            {...ENTRA.area}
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
            {...ENTRA.linea}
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
                {...ENTRA.area}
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
                href={`/actividades/${p.achieved_in_activity_id}`}
                transitionTypes={IR_AL_DETALLE}
                aria-label={tooltip}
              >
                {dot}
              </Link>
            );
          })}
      </svg>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {yTicks.map((w, i) => (
          <EtiquetaDeGrafica key={`yl-${i}`} left={pct(PAD_LEFT + 4, WIDTH)} top={pct(yOf(w) - 2, HEIGHT)} horizontal="inicio" vertical="encima">
            {w} W
          </EtiquetaDeGrafica>
        ))}
        {TICK_LABELS.filter((t) => t.s >= minDuration && t.s <= maxDuration).map((t) => (
          <EtiquetaDeGrafica key={`xl-${t.s}`} left={pct(xOf(t.s), WIDTH)} top={pct(HEIGHT - PAD_BOTTOM + 6, HEIGHT)} vertical="debajo">
            {t.label}
          </EtiquetaDeGrafica>
        ))}
      </div>
      </div>

      <div className="flex items-center gap-4 text-[0.75rem] text-[color:var(--color-fg-muted)]">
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
    </EntradaDeGrafica>
  );
}
