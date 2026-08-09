/**
 * TEMPORAL — parte del banco de direcciones de diseño. Se borra tras elegir.
 *
 * Perfil del entreno SIN deformar las etiquetas. El SVG mantiene
 * `preserveAspectRatio="none"` porque las barras SÍ deben estirarse al ancho
 * disponible; las etiquetas de zona salen del SVG y se posicionan en % por
 * encima, así el motor de texto las dibuja con sus proporciones reales.
 */
import { flattenStructure, zoneHeight } from "@/lib/workouts/profile";
import { zoneColor, zoneFgColor } from "@/lib/design/tokens";
import type { WorkoutStructure } from "@/lib/workouts/structure";

export interface ProfileProps {
  structure: WorkoutStructure | null;
  height?: number;
  /** Ancho mínimo (en % del total) para que quepa la etiqueta de zona. */
  labelMinPct?: number;
  className?: string;
  /** Radio de las barras. */
  radius?: number;
  gridlines?: boolean;
}

export function Profile({
  structure,
  height = 130,
  labelMinPct = 7,
  className,
  radius = 3,
  gridlines = true,
}: ProfileProps) {
  const blocks = flattenStructure(structure);
  const total = blocks.reduce((s, b) => s + b.weight, 0);
  if (!blocks.length || total <= 0) return null;

  const W = 1000;
  const padTop = 8;
  const padBottom = 2;
  const innerH = height - padTop - padBottom;
  const widths = blocks.map((b) => (b.weight / total) * W);
  const offsets = widths.map((_, i) =>
    widths.slice(0, i).reduce((s, w) => s + w, 0),
  );

  return (
    <div className={className} style={{ position: "relative", height }}>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Perfil de intensidad del entreno"
        style={{ display: "block", width: "100%", height }}
      >
        {gridlines &&
          ["Z2", "Z4", "Z6"].map((z) => {
            const y = height - padBottom - innerH * zoneHeight(z);
            return (
              <line
                key={z}
                x1={0}
                x2={W}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeWidth={1}
                strokeOpacity={0.6}
                strokeDasharray="2 6"
              />
            );
          })}
        {blocks.map((b, i) => {
          const h = innerH * zoneHeight(b.zone);
          const y = height - padBottom - h;
          const w = Math.max(widths[i] - 2.5, 1);
          const isRest = b.kind === "rest";
          return (
            <rect
              key={i}
              x={offsets[i]}
              y={y}
              width={w}
              height={h}
              rx={radius}
              fill={isRest ? "var(--color-border)" : zoneColor(b.zone)}
              fillOpacity={isRest ? 0.55 : 1}
            />
          );
        })}
      </svg>

      {/* Capa de etiquetas en HTML: fuera del SVG deformado. */}
      <div
        aria-hidden
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {blocks.map((b, i) => {
          const pct = (widths[i] / W) * 100;
          if (b.kind === "rest" || !b.zone || pct < labelMinPct) return null;
          const h = innerH * zoneHeight(b.zone);
          const top = height - padBottom - h;
          const left = ((offsets[i] + widths[i] / 2) / W) * 100;
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                left: `${left}%`,
                top,
                transform: "translateX(-50%)",
                marginTop: 3,
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.02em",
                lineHeight: 1,
                color: zoneFgColor(b.zone),
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {b.zone}
            </span>
          );
        })}
      </div>
    </div>
  );
}
