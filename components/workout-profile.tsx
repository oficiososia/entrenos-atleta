import {
  flattenStructure,
  zoneColor,
  zoneHeight,
  type ProfileBlock,
} from "@/lib/workouts/profile";
import type { WorkoutStructure } from "@/lib/workouts/structure";

/**
 * Mini-gráfico de barras que representa la "forma" del entreno: cada bloque
 * de la estructura como una barra coloreada por zona, ancho proporcional a
 * su peso (distancia o duración) y altura proporcional a la intensidad.
 *
 * Render SVG puro, sin JS. Estilo intervals.icu/TrainingPeaks.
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
  const padBottom = 8;
  const innerH = height - padTop - padBottom;

  let cursorX = 0;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`block h-[64px] w-full ${className ?? ""}`}
      role="img"
      aria-label="Perfil del entreno planeado"
      preserveAspectRatio="none"
    >
      {/* Base */}
      <line
        x1={0}
        x2={width}
        y1={height - padBottom + 0.5}
        y2={height - padBottom + 0.5}
        stroke="#E5E7EB"
        strokeWidth={1}
      />
      {blocks.map((b, i) => {
        const w = (b.weight / totalWeight) * width;
        const h = innerH * zoneHeight(b.zone);
        const x = cursorX;
        cursorX += w;
        const y = height - padBottom - h;
        return (
          <BarBlock
            key={i}
            block={b}
            x={x}
            y={y}
            w={w}
            h={h}
            innerH={innerH}
            padTop={padTop}
            padBottom={padBottom}
            height={height}
          />
        );
      })}
    </svg>
  );
}

function BarBlock({
  block: b,
  x,
  y,
  w,
  h,
}: {
  block: ProfileBlock;
  x: number;
  y: number;
  w: number;
  h: number;
  innerH: number;
  padTop: number;
  padBottom: number;
  height: number;
}) {
  const fill = zoneColor(b.zone, b.kind);
  const isRest = b.kind === "rest";
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={Math.max(w - 0.5, 0.5)}
        height={h}
        fill={fill}
        fillOpacity={isRest ? 0.4 : 1}
        rx={1}
      />
      {/* Si la barra es ancha, dibujamos la etiqueta de zona dentro */}
      {w > 24 && b.zone && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 3}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="white"
          style={{ pointerEvents: "none" }}
        >
          {b.zone}
        </text>
      )}
    </g>
  );
}
