import { zoneFgColor } from "@/lib/design/tokens";
import {
  flattenStructure,
  zoneColor,
  zoneHeight,
} from "@/lib/workouts/profile";
import type { WorkoutStructure } from "@/lib/workouts/structure";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";

/**
 * Mini-gráfico de barras que representa la "forma" del entreno: cada bloque
 * de la estructura como una barra coloreada por zona, ancho proporcional a
 * su peso (distancia o duración) y altura proporcional a la intensidad.
 *
 * Estilo intervals.icu / TrainingPeaks:
 *   - Bars con gap visible entre cada una (no se funden en un bloque uniforme).
 *   - Send-off rests (`c/X'XX"`) se ven como barra-rest gris baja.
 *   - "Spacer" blocks (entre iteraciones de outer repeat) son huecos
 *     verticales con una marca punteada para separar grupos.
 *   - Rest blocks tienen patrón de líneas diagonales sutil para distinguir
 *     de los intervals (estilo intervals.icu).
 *
 * Movimiento (fase 4B): la primera vez que se ve, cada barra crece desde la
 * línea base (`EntradaDeGrafica`; el SVG va dentro de su `<div>`).
 */
export function WorkoutProfile({
  structure,
  width = 320,
  height = 64,
  className,
}: {
  structure: WorkoutStructure | null | undefined;
  width?: number;
  height?: number;
  className?: string;
}) {
  const blocks = flattenStructure(structure);
  if (blocks.length === 0) return null;

  const totalWeight = blocks.reduce((s, b) => s + b.weight, 0);
  if (totalWeight <= 0) return null;

  const padTop = 4;
  const padBottom = 10;
  const innerH = height - padTop - padBottom;
  // Hueco visible entre bars (px del viewBox).
  const GAP = 1.5;

  // Anchos y desplazamientos acumulados precomputados. No mutamos una variable
  // durante el render (regla react-hooks/immutability).
  const widths = blocks.map((b) => (b.weight / totalWeight) * width);
  const offsets = widths.map((_, i) =>
    widths.slice(0, i).reduce((s, ww) => s + ww, 0),
  );

  return (
    <EntradaDeGrafica>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`block h-[64px] w-full ${className ?? ""}`}
        role="img"
        aria-label="Perfil del entreno planeado"
        preserveAspectRatio="none"
      >
        <defs>
          {/* Patrón diagonal sutil para los rests, da look "rayado" tipo intervals.icu */}
          <pattern
            id="restStripes"
            x="0"
            y="0"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="4"
              stroke="var(--color-fg-subtle)"
              strokeWidth="1.5"
              strokeOpacity="0.5"
            />
          </pattern>
        </defs>

        {/* Línea base */}
        <line
          x1={0}
          x2={width}
          y1={height - padBottom + 0.5}
          y2={height - padBottom + 0.5}
          stroke="var(--color-border)"
          strokeWidth={1}
        />

        {blocks.map((b, i) => {
          const w = widths[i];
          const x = offsets[i];

          if (b.kind === "spacer") {
            // Separador vertical punteado en el centro del spacer
            const cx = x + w / 2;
            return (
              <line
                key={i}
                x1={cx}
                x2={cx}
                y1={padTop}
                y2={height - padBottom}
                stroke="var(--color-fg-subtle)"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            );
          }

          const h = innerH * zoneHeight(b.zone);
          const y = height - padBottom - h;
          const drawW = Math.max(w - GAP, 0.8);
          const isRest = b.kind === "rest";

          return (
            <g key={i}>
              {/* Fill base */}
              <rect
                {...ENTRA.barra}
                x={x}
                y={y}
                width={drawW}
                height={h}
                fill={zoneColor(b.zone, b.kind)}
                fillOpacity={isRest ? 0.55 : 1}
                rx={1.5}
              />
              {/* Para rests, capa de rayas diagonales encima */}
              {isRest && (
                <rect
                  {...ENTRA.barra}
                  x={x}
                  y={y}
                  width={drawW}
                  height={h}
                  fill="url(#restStripes)"
                  rx={1.5}
                />
              )}
              {/* Etiqueta de zona si la barra es lo bastante ancha */}
              {w > 22 && b.zone && !isRest && (
                <text
                  x={x + drawW / 2}
                  y={y + h / 2 + 3}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill={zoneFgColor(b.zone)}
                  style={{ pointerEvents: "none" }}
                >
                  {b.zone}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </EntradaDeGrafica>
  );
}
