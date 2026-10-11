// ESPEJO de entrenos-online/components/strava/pace-curve-chart.tsx — adaptado: mismo gráfico y mismos datos, con los tokens visuales de esta app (allí, los de shadcn). Un arreglo aquí debe llevarse allí (y al revés).
import Link from "next/link";
import { Trophy } from "lucide-react";

import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { formatTimePrecise } from "@/lib/strava/format";
import type { AggregatedBestEffort } from "@/lib/strava/best-efforts-aggregate";

import styles from "./strava.module.css";

/**
 * Curva tiempo↔distancia para mejores marcas (running). Server SVG inline.
 *
 * X = distancia (log) — abarcamos 400m..maratón.
 * Y = tiempo en segundos (invertido visualmente: distancias mayores → tiempos
 * mayores, pero el "mejor" en una distancia siempre es el menor de los
 * persistidos, no comparamos sobre el eje).
 *
 * Junto al chart, lista compacta con cada distancia, tiempo y fecha.
 */

const WIDTH = 720;
const HEIGHT = 280;
const PAD_LEFT = 52;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 36;

function fmtDistance(m: number): string {
  if (m < 1000) return `${m}m`;
  // exact common distances → exact labels
  const km = m / 1000;
  if (Math.abs(m - 1609.34) < 1) return "1mi";
  if (Math.abs(m - 21097.5) < 1) return "HM";
  if (Math.abs(m - 42195) < 1) return "M";
  if (Number.isInteger(km)) return `${km}k`;
  return `${km.toFixed(1)}k`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
}

export function PaceCurveChart({
  efforts,
}: {
  efforts: AggregatedBestEffort[];
}) {
  if (efforts.length === 0) {
    return (
      <EmptyState
        icon={<Trophy className="size-6" aria-hidden />}
        title="Sin mejores marcas todavía"
        description="Sincroniza actividades de carrera para ver tus mejores tiempos por distancia."
      />
    );
  }

  const minDist = Math.min(...efforts.map((e) => e.distance_m));
  const maxDist = Math.max(...efforts.map((e) => e.distance_m));
  const maxSec = Math.max(...efforts.map((e) => e.best_seconds));

  const logMin = Math.log10(minDist);
  const logMax = Math.log10(maxDist);
  const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;

  // Round y-axis up to nice number
  const yMax = Math.ceil(maxSec / 600) * 600 || 600;

  function xOf(m: number): number {
    const t = (Math.log10(m) - logMin) / (logMax - logMin || 1);
    return PAD_LEFT + t * innerW;
  }
  function yOf(sec: number): number {
    const t = sec / (yMax || 1);
    return PAD_TOP + t * innerH; // bigger time = lower on the chart
  }

  const d = efforts
    .map(
      (e, i) =>
        `${i === 0 ? "M" : "L"} ${xOf(e.distance_m).toFixed(1)} ${yOf(e.best_seconds).toFixed(1)}`,
    )
    .join(" ");

  // X ticks based on actual efforts (max 6)
  const tickStep = Math.max(1, Math.ceil(efforts.length / 6));
  const xTicks = efforts.filter((_, i) => i % tickStep === 0);

  // Y ticks (4 lines)
  const yTickCount = 4;
  const yTicks: number[] = [];
  for (let i = 0; i <= yTickCount; i++) {
    yTicks.push(Math.round((yMax / yTickCount) * i));
  }

  return (
    /* El `lg:grid-cols-[2fr_1fr]` que había aquí disparaba por VENTANA: a
     * 1024px de pantalla se abría la lista lateral aunque la gráfica estuviera
     * metida en una columna de 700px, y la lista se comía un tercio del dibujo
     * justo cuando menos sitio sobraba. Ahora la pregunta la hace la CAJA
     * (`@container`), y el umbral —660px— está calculado para que el dibujo
     * nunca baje de los ~430px que tiene en un teléfono. Detalle en
     * `strava.module.css`.
     *
     * Son dos divs porque un elemento no puede consultar su propio ancho: el
     * de fuera es el contenedor, el de dentro la rejilla que responde. */
    <div className={styles.consulta}>
      <div className={styles.partidoMarcas}>
        {/* Techo de 760px. Sin él, a 1920px de ventana esta columna llega a 880px
            y el SVG escala entero con ella: el texto de los ejes, que va en
            unidades de viewBox, pasaría de ~10 a ~12px y la altura de 280 a 342.
            Aquí el techo puede ir en el propio `<svg>` porque esta gráfica no
            tiene puntero ni tooltip que posicionar contra una caja. */}
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className={cn("w-full", styles.grafica)}
          role="img"
          aria-label="Curva de mejores marcas por distancia"
        >
          {yTicks.map((s, i) => {
            const y = yOf(s);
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
                  {formatTimePrecise(s)}
                </text>
              </g>
            );
          })}

          <line
            x1={PAD_LEFT}
            x2={WIDTH - PAD_RIGHT}
            y1={HEIGHT - PAD_BOTTOM}
            y2={HEIGHT - PAD_BOTTOM}
            stroke="var(--color-border)"
            strokeWidth="1"
          />
          {xTicks.map((e) => {
            const x = xOf(e.distance_m);
            return (
              <g key={`x-${e.distance_m}`}>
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
                  {fmtDistance(e.distance_m)}
                </text>
              </g>
            );
          })}

          <path
            d={d}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="2"
          />

          {efforts.map((e) => {
            const cx = xOf(e.distance_m);
            const cy = yOf(e.best_seconds);
            const tooltip = `${fmtDistance(e.distance_m)} · ${formatTimePrecise(e.best_seconds)} · ${fmtDate(e.achieved_at)}`;
            return (
              <Link
                key={`pt-${e.distance_m}`}
                href={`/strava/actividad/${e.activity_id}`}
                aria-label={tooltip}
              >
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
              </Link>
            );
          })}
        </svg>

        <ul className="flex flex-col gap-1 text-xs">
          {efforts.map((e) => (
            <li
              key={`row-${e.distance_m}`}
              className="flex items-center justify-between gap-2 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2"
            >
              <span className="w-12 font-semibold text-[color:var(--color-fg)]">
                {fmtDistance(e.distance_m)}
              </span>
              <Link
                href={`/strava/actividad/${e.activity_id}`}
                className="flex-1 truncate text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)] hover:underline"
              >
                <span className="tabular-nums">
                  {formatTimePrecise(e.best_seconds)}
                </span>
                <span className="ml-1 text-[10px] text-[color:var(--color-fg-subtle)]">
                  {fmtDate(e.achieved_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
